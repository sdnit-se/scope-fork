#!/bin/bash
# Builds Scope and tries the whole program from outside.
set -euo pipefail
cd "$(dirname "$0")/../.."
export WORK SSL_CERT_FILE; WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT; trap 'exit 1' INT TERM
./try postgres
# The next release, and one that this one cannot work beside: a new kind, better words for a field, and a step in SQL that takes long. They
# are built beside this one, from what Blood has worked out so far.
mkdir "$WORK/later"; cp -r --reflink=auto .blood try workspace.blood package.lock blood-lint.json move server stand "$WORK/later"
( cd "$WORK/later"; cp server/prove/next.txt server/next.blood
  sed -i 's|^    ground(mut b)?|&\n    next_release(mut b)?|' server/main.blood
  sed -i 's|"Street", .Text|"Street and number", .Text|' server/customers/customers.blood
  ./try blood build --dev scope.main -o "$WORK/next"
  sed -i 's|breaks: false|breaks: true|; s|"boat.named|"boat.named.again|g; s|pg_sleep(0)|pg_sleep(11)|' server/next.blood
  ./try blood build --dev scope.main -o "$WORK/breaking" ) & later=$!
./try blood build scope.main -o "$WORK/scope"
wait $later
# The screens, and what tries the program, are written against the types that the server gives.
./try types "$WORK/scope"
cd server
( cd client && bun install --silent --frozen-lockfile && ./node_modules/.bin/tsc -p . )
SSL_CERT_FILE=$WORK/cert.pem; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost -out "$SSL_CERT_FILE" -keyout "$SSL_CERT_FILE.key" 2>/dev/null
# On four cores, as a small server has. Blood gives a program more threads on a large machine, which hides that it asks for too many.
first=$((RANDOM % ($(nproc) > 4 ? $(nproc) - 3 : 1)))
taskset --cpu-list $first-$((first + 3)) bun prove/prove.ts "$@"
