#!/bin/bash
# Checks all of the stand: lint and tests, and then a build that is started the way a person does. It needs curl, jq and Python beside what
# `try` needs, and leaves nothing behind.
set -euo pipefail
cd "$(dirname "$0")/.."
WORK=$(mktemp -d); trap 'kill "${STAND:-}" 2>/dev/null || true; rm -rf "$WORK"' EXIT; trap 'exit 1' INT TERM
./try stand
./try blood build stand.main -o "$WORK/stand"
cd stand

openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost -out "$WORK/cert.pem" -keyout "$WORK/cert.pem.key" 2>/dev/null
fails() { if "$@" >"$WORK/out" 2>"$WORK/err"; then echo "it should have refused: $*"; exit 1; fi; grep -q "$WANT" "$WORK/err" || { cat "$WORK/err"; exit 1; }; }
WANT=usage fails "$WORK/stand"
WANT='cannot be read' fails "$WORK/stand" "$WORK/none.json"
echo '{"googel":{}}' > "$WORK/wrong.json"; WANT='cannot be read at' fails "$WORK/stand" "$WORK/wrong.json"
WANT='not a certificate' fails env STAND_CERT="$WORK/none.pem" "$WORK/stand" world.json
# Twice, since the same message gets another id in another run.
for run in 1 2; do
  [ -z "${STAND:-}" ] || { kill "$STAND"; wait "$STAND" || true; }
  : > "$WORK/places"; STAND_CERT="$WORK/cert.pem" "$WORK/stand" world.json > "$WORK/places" & STAND=$!
  for _ in $(seq 100); do [ -s "$WORK/places" ] && break; sleep 0.05; done
  curl -sS -d '{"account":"seller@scope.example.test","raw":"Subject: Hi\r\n\r\nx"}' "$(jq -r .control "$WORK/places")/gmail/arrive" | jq -er .id > "$WORK/id$run"
done
if cmp -s "$WORK/id1" "$WORK/id2"; then echo "two runs gave the same id"; exit 1; fi
for at in http https; do
  curl -sS --cacert "$WORK/cert.pem" -H 'X-Token: kleer-key' -H 'Content-Type: application/json' "$(jq -r .$at "$WORK/places")/api.kleer.se/v1/company/4711/client" | jq -e '.size == 2' > /dev/null
done
curl -sS "$(jq -r .control "$WORK/places")/asked" | jq -e 'length == 2' > /dev/null
WANT='cannot be opened' fails env STAND_HTTP="$(jq -r .http "$WORK/places" | cut -d: -f3)" "$WORK/stand" world.json
echo "ok: the stand starts, answers and says no to a wrong setup"

# And all of it together, the way everybody begins who builds anything here: one page, seen by somebody who works in the invented company.
cd ..; COMPANY=none CHROMIUM=${CHROMIUM:-$(command -v google-chrome || true)} ./start company anew -- front/look.ts /objects/companies > "$WORK/page" || { cat "$WORK/page"; exit 1; }
grep -q ' AB$' "$WORK/page" || { echo "This is no list of companies:"; cat "$WORK/page"; exit 1; }
echo "ok: Scope starts and shows a page"
