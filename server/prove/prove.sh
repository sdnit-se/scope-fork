#!/bin/bash
# Builds Scope and tries the whole program from outside. The only thing it leaves behind is client/scope.ts, the types that the screens are
# built with. When those were not up to date it says so at the end and fails, since they are to be committed.
set -euo pipefail
cd "$(dirname "$0")/../.."
export WORK SSL_CERT_FILE; WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT; trap 'exit 1' INT TERM
./try postgres
./try blood build scope.main -o "$WORK/scope"
# The next release, and one that this one cannot work beside: a new kind, better words for a field, and a step in SQL that takes long.
mkdir "$WORK/later"; cp -r --reflink=auto .blood workspace.blood package.lock move server stand "$WORK/later"
( cd "$WORK/later"; export BLOOD_OBJ_CACHE=0; rm -rf .blood/store-main/k2-objects; cp server/prove/next.txt server/next.blood
  sed -i 's|^    ground(mut b)?|&\n    next_release(mut b)?|' server/main.blood
  sed -i 's|"Street", .Text|"Street and number", .Text|' server/customers/customers.blood
  blood build --dev scope.main -o "$WORK/next"
  sed -i 's|breaks: false|breaks: true|; s|"boat.named|"boat.named.again|g; s|pg_sleep(0)|pg_sleep(11)|' server/next.blood
  blood build --dev scope.main -o "$WORK/breaking" )
# The screens, and what tries the program, are written against the types that the server gives.
cd server; types=types_$$; psql() { docker exec scope-trials-19 psql --quiet --username postgres --command "$1"; }
psql "CREATE DATABASE $types"
SCOPE_DATABASE_URL="postgres://postgres@127.0.0.1:29019/$types?sslmode=disable" SCOPE_SECRET="a word that is long enough for this one" "$WORK/scope" types > "$WORK/scope.ts" 2>"$WORK/types.log" || { cat "$WORK/types.log"; exit 1; }
psql "DROP DATABASE $types"
stale=0; cmp --silent "$WORK/scope.ts" client/scope.ts || { cp "$WORK/scope.ts" client/scope.ts; stale=1; }
( cd client && bun install --silent --frozen-lockfile && ./node_modules/.bin/tsc -p . )
SSL_CERT_FILE=$WORK/cert.pem; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost -out "$SSL_CERT_FILE" -keyout "$SSL_CERT_FILE.key" 2>/dev/null
# On four cores, as a small server has. Blood gives a program more threads on a large machine, which hides that it asks for too many.
first=$((RANDOM % ($(nproc) > 4 ? $(nproc) - 3 : 1)))
taskset --cpu-list $first-$((first + 3)) bun prove/prove.ts "$@"
if [ $stale = 1 ]; then echo "Everything holds, but client/scope.ts was not what the server gives. It is now, so commit it."; exit 1; fi
