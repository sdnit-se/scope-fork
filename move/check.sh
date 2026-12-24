#!/bin/bash
# Checks, lints, tests and builds `move`, and then tries the whole program from outside. It needs Docker, Bun, OpenSSL's headers and Blood,
# and the server's folder beside it, or wherever SERVER says. `check.sh kill` does only the parts of the last step that have "kill" in
# their name. With OLD_COMPANY, a running PostgreSQL's address of an old database, that one is moved in the last step too.
set -euo pipefail
cd "$(dirname "$0")"
export BLOOD_QUERY_V2_COLD=1 BLOOD_JOBS="${BLOOD_JOBS:-4}" WORK; WORK="$(mktemp -d)"
SERVER="$(cd "${SERVER:-../server}" && pwd)"
pg=move-check-$$
trap 'docker rm --force --volumes "$pg" >/dev/null 2>&1; rm -rf "$WORK"' EXIT
trap 'exit 1' INT TERM
port=$((20000 + RANDOM % 20000))
docker run --detach --name "$pg" --env POSTGRES_PASSWORD=admin --publish "127.0.0.1:$port:5432" --shm-size 256m docker.io/library/postgres:16 -c fsync=off -c full_page_writes=off -c max_connections=300 >/dev/null
export MOVE_TRIAL_URL="postgres://postgres:admin@127.0.0.1:$port/postgres?sslmode=disable"
until docker exec "$pg" pg_isready --quiet --host 127.0.0.1 --username postgres; do sleep 0.2; done
sql() { docker exec --interactive "$pg" psql --quiet --no-psqlrc --username postgres --set ON_ERROR_STOP=1 --dbname "$@" >/dev/null; }

# An old database as the old program would have left it, and a new one as the server makes it.
( cd "$SERVER" && blood build -o "$WORK/scope" )
sql postgres -c 'CREATE DATABASE move_old' -c 'CREATE DATABASE move_new'
sql move_old < trial/old.sql
SCOPE_DATABASE_URL="${MOVE_TRIAL_URL%/*}/move_new?sslmode=disable" SCOPE_SECRET="a word that is long enough for this one" "$WORK/scope" types >/dev/null 2>"$WORK/types.log" || { cat "$WORK/types.log"; exit 1; }
if [ -n "${OLD_COMPANY:-}" ]; then sql postgres -c 'CREATE DATABASE old_company'; docker run --rm --network host docker.io/library/postgres:16 pg_dump --no-owner --no-privileges "$OLD_COMPANY" | sql old_company; fi

if [ $# = 0 ]; then blood check; blood lint move; blood test --timeout 300; fi
blood build -o "$WORK/move"
bun prove/prove.ts "$@"
