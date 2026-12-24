#!/bin/bash
# Lints, tests and builds `move`, and then tries the whole program from outside. It needs Docker, Bun, OpenSSL and Blood. `check.sh tests`
# stops after the tests, and `check.sh kill` does only the parts of the last step that have "kill" in their name. With OLD_COMPANY, a
# running PostgreSQL's address of an old database, that one is moved in the last step too.
set -euo pipefail
cd "$(dirname "$0")/.."
export WORK; WORK="$(mktemp -d)"
pg=move-check-$$
trap 'docker rm --force --volumes "$pg" >/dev/null 2>&1; rm -rf "$WORK"' EXIT
trap 'exit 1' INT TERM
port=$((20000 + RANDOM % 12000))
docker run --detach --name "$pg" --env POSTGRES_PASSWORD=admin --publish "127.0.0.1:$port:5432" --memory 3g --shm-size 256m --tmpfs /var/lib/postgresql/data docker.io/library/postgres:16 \
  -c fsync=off -c full_page_writes=off -c synchronous_commit=off -c autovacuum=off -c jit=off -c max_connections=300 >/dev/null
export MOVE_TRIAL_URL="postgres://postgres:admin@127.0.0.1:$port/postgres?sslmode=disable"
until docker exec "$pg" pg_isready --quiet --host 127.0.0.1 --username postgres; do sleep 0.2; done
sql() { docker exec --interactive "$pg" psql --quiet --no-psqlrc --username postgres --set ON_ERROR_STOP=1 --dbname "$@" >/dev/null; }

if [ "${1:-}" != tests ]; then ./try blood build moving.main -o "$WORK/move"; fi
./try blood build --dev scope.main -o "$WORK/scope"

# The folder where the old program keeps what people have sent up.
export OLD_FILES="$WORK/files"; mkdir "$OLD_FILES"
# An old database as the old program would have left it, and a new one as the server makes it, where somebody has said where the company is.
sql postgres -c 'CREATE DATABASE move_old' -c 'CREATE DATABASE move_marketing' -c 'CREATE DATABASE move_pages' -c 'CREATE DATABASE move_new'
of() { cat $(ls "move/trial/$1.sql" 2>/dev/null) $(ls move/*/"$1.sql" | grep -v trial); } # what every area reads, and what each brings of its own
of old | sql move_old
of marketing | sql move_marketing
of pages | sql move_pages
sql postgres -c 'CREATE DATABASE move_silent TEMPLATE move_marketing' # where nobody has written anything, and which all may look in
export SCOPE_SECRET="a word that is long enough for this one" SCOPE_ADDRESS=https://crm.example.test SCOPE_LISTEN="127.0.0.1:$((port + 1))"
scope() { SCOPE_DATABASE_URL="${MOVE_TRIAL_URL%/*}/$1?sslmode=disable" "$WORK/scope" "${@:2}" 2>"$WORK/scope.log" || { cat "$WORK/scope.log"; return 1; }; }
scope move_new settle >/dev/null
sql move_new -c "BEGIN; SELECT set_config('scope.who', '{\"via\":\"check.sh\"}', true); UPDATE setting SET value = '\"Europe/Stockholm\"' WHERE name = 'zone'; COMMIT"
# And one where the server itself has sealed something, which a test opens.
sql postgres -c 'CREATE DATABASE move_sealed TEMPLATE move_new'
key="$(scope move_sealed key trial owner)"
SCOPE_DATABASE_URL="${MOVE_TRIAL_URL%/*}/move_sealed?sslmode=disable" "$WORK/scope" serve >/dev/null 2>&1 & server=$!
curl --silent --fail --retry 50 --retry-delay 1 --retry-all-errors --output /dev/null "http://$SCOPE_LISTEN/readyz"
curl --silent --fail --output /dev/null "http://$SCOPE_LISTEN/do" -H "authorization: Bearer $key" -H 'content-type: application/json' --data '{"steps":[{"do":"change","with":{"changes":[{"kind":"setting","id":"00000000-0000-4000-8000-000000000401","make":true,"set":{"name":"sealed","secret":"Hej på dig"}}]}}]}'
kill "$server"; wait "$server" 2>/dev/null || true
if [ -n "${OLD_COMPANY:-}" ]; then sql postgres -c 'CREATE DATABASE old_company'; docker run --rm --network host docker.io/library/postgres:16 pg_dump --no-owner --no-privileges "$OLD_COMPANY" | sql old_company; fi

if [ "${1:-tests}" = tests ]; then ./try blood lint move; ./try blood test --timeout 300 --slowest 6 move; fi
if [ "${1:-}" = tests ]; then exit; fi
cd move
if [ $# = 0 ]; then
  # The two parts that cut it off take longest, and neither minds the other. How fast it is shows when nothing else is under way.
  bun prove/prove.ts 'kill it while it lays' & cut=$!
  bun prove/prove.ts 'kill it while lists'; wait "$cut"
  set -- '^(?!kill)'
fi
bun prove/prove.ts "$@"
