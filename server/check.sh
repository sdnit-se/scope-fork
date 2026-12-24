#!/bin/bash
# Checks, lints, tests and builds Scope, and then tries the whole program from outside. It needs Docker, Bun, OpenSSL and Blood, and
# leaves nothing behind but client/scope.ts, the types that the screens are built with. When those were not up to date it says so at the
# end and fails, since they are to be committed. `check.sh kill` does only the parts of the last step that have "kill" in their name.
set -euo pipefail
cd "$(dirname "$0")"
export BLOOD_QUERY_V2_COLD=1 BLOOD_JOBS="${BLOOD_JOBS:-4}" WORK; WORK="$(mktemp -d)"
export PG_CONTAINER=scope-check-$$ SSL_CERT_FILE="$WORK/cert.pem"
trap 'docker rm --force --volumes "$PG_CONTAINER" >/dev/null 2>&1; rm -rf "$WORK"' EXIT
trap 'exit 1' INT TERM
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost -out "$SSL_CERT_FILE" -keyout "$SSL_CERT_FILE.key" 2>/dev/null
port=$((20000 + RANDOM % 20000))
docker run --rm --detach --name "$PG_CONTAINER" --env POSTGRES_PASSWORD=admin --publish "127.0.0.1:$port:5432" docker.io/library/postgres:16 -c fsync=off -c full_page_writes=off -c max_connections=300 >/dev/null
export SCOPE_TRIAL_URL="postgres://postgres:admin@127.0.0.1:$port/postgres?sslmode=disable"
until docker exec "$PG_CONTAINER" pg_isready --quiet --host 127.0.0.1 --username postgres; do sleep 0.2; done

blood pkg fetch
if [ $# = 0 ]; then blood check; blood lint scope; blood test --timeout 300; fi
blood build -o "$WORK/scope" & builds=($!)
# The next release, and one that this one cannot work beside: a new kind, better words for a field, and a step in SQL that takes long.
for name in next breaking; do
  mkdir "$WORK/$name-src"
  find . -name .blood -prune -o -name node_modules -prune -o -name '*.blood' -print0 | xargs -0 cp --parents -t "$WORK/$name-src"; cp package.lock "$WORK/$name-src/"; cp prove/next.txt "$WORK/$name-src/next.blood"
  ( cd "$WORK/$name-src"
    sed -i 's|^    ground(mut b)?|&\n    next_release(mut b)?|' main.blood
    sed -i 's|"Street", .Text|"Street and number", .Text|' customers/customers.blood
    if [ $name = breaking ]; then sed -i 's|breaks: false|breaks: true|; s|"boat.named|"boat.named.again|g; s|pg_sleep(0)|pg_sleep(11)|' next.blood; fi
    exec blood build -o "$WORK/$name" ) & builds+=($!)
done
for build in "${builds[@]}"; do wait "$build"; done
# The screens, and what tries the program, are written against the types that the server gives.
docker exec "$PG_CONTAINER" createdb --username postgres types
SCOPE_DATABASE_URL="${SCOPE_TRIAL_URL%/*}/types?sslmode=disable" SCOPE_SECRET="a word that is long enough for this one" "$WORK/scope" types > "$WORK/scope.ts" 2>"$WORK/types.log" || { cat "$WORK/types.log"; exit 1; }
stale=0; cmp --silent "$WORK/scope.ts" client/scope.ts || { cp "$WORK/scope.ts" client/scope.ts; stale=1; }
( cd client && bun install --silent --frozen-lockfile && ./node_modules/.bin/tsc -p . )
# On four cores, as a small server has. Blood gives a program more threads on a large machine, which hides that it asks for too many.
first=$((RANDOM % ($(nproc) > 4 ? $(nproc) - 3 : 1)))
taskset --cpu-list $first-$((first + 3)) bun prove/prove.ts "$@"
if [ $stale = 1 ]; then echo "Everything holds, but client/scope.ts was not what the server gives. It is now, so commit it."; exit 1; fi
