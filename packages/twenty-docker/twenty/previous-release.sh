#!/usr/bin/env bash
# usage: previous-release.sh <image> <scope binary production runs> <directory for logs>
set -euo pipefail
image=$1 previous=$(realpath "$2") out=$3
snapshot=$(realpath "$(dirname "$0")/../../../crates/twenty")
export DB=scope-previous-$$
mkdir -p "$out"
work=$(mktemp -d)
cleanup() {
  [ -z "${api:-}" ] || kill "$api" 2>/dev/null || true
  podman rm -fv "$DB" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

secret=$(openssl rand -hex 32)
openssl rand -hex 16 | tr -d '\n' > "$work/server-password"
chmod 644 "$work/server-password"
export SCOPE_ADMIN_DATABASE_URL="postgres://postgres:$secret@127.0.0.1:35432/default"
export SCOPE_DATABASE_PASSWORD_FILE=$work/server-password
podman run -d --network host --name "$DB" -e POSTGRES_PASSWORD="$secret" -e POSTGRES_DB=default \
  docker.io/library/postgres:16@sha256:485935f94cc7165afa896978809c37b592dc07f0a37d2c8f645f12412d0212c8 \
  -c listen_addresses=127.0.0.1 -c port=35432 >/dev/null
deadline=$((SECONDS + 60))
until podman exec "$DB" pg_isready -h 127.0.0.1 -p 35432 -U postgres -d default >/dev/null 2>&1; do
  if [ "$(podman inspect -f '{{.State.Running}}' "$DB" 2>/dev/null)" != true ] || [ "$SECONDS" -ge "$deadline" ]; then
    podman logs "$DB" >&2 || true
    echo 'PostgreSQL did not start within a minute (is port 35432 taken?)' >&2
    exit 1
  fi
  sleep 1
done
{
  cat "$snapshot/schema.sql"
  echo 'SET search_path = workspace_snapshot, public;'
  cat "$snapshot/rows.sql"
  echo 'UPDATE core."userSession" SET "lastActiveAt" = now();'
  echo "INSERT INTO company (id, name) VALUES ('20000000-0000-4000-8000-000000000001', 'Exempel AB');"
  echo "INSERT INTO person (id, \"nameFirstName\", \"nameLastName\", \"jobTitle\", \"companyId\") VALUES
    ('10000000-0000-4000-8000-000000000001', 'Anna', 'Exempel', 'VD', '20000000-0000-4000-8000-000000000001'),
    ('10000000-0000-4000-8000-000000000002', 'Bo', 'Exempel', NULL, NULL);"
} | podman exec -i "$DB" psql -h 127.0.0.1 -p 35432 -U postgres -d default -XtAq -v ON_ERROR_STOP=1 > "$out/fixture.log"

"$previous" migrate > "$out/previous-migrate.log" 2>&1 || { cat "$out/previous-migrate.log" >&2; exit 1; }
SCOPE_DATABASE_URL=postgres://scope_server@127.0.0.1:35432/default SCOPE_LISTEN=127.0.0.1:38791 \
  SCOPE_ORIGIN=http://localhost:38791 "$previous" api > "$out/previous-api.log" 2>&1 &
api=$!
deadline=$((SECONDS + 60))
until curl -fsS -o /dev/null http://127.0.0.1:38791/healthz 2>/dev/null; do
  if ! kill -0 "$api" 2>/dev/null || [ "$SECONDS" -ge "$deadline" ]; then
    cat "$out/previous-api.log" >&2
    echo 'the previous scope api did not answer within a minute (is port 38791 taken?)' >&2
    exit 1
  fi
  sleep 0.2
done

ask() {
  python3 -I - "$snapshot/tokens.json" "$1" "$out" <<'PY'
import json, os, subprocess, sys, urllib.error, urllib.request

tokens, stage, out = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]

def call(name, body, who="admin", cookie=False):
    headers = {"content-type": "application/json"}
    if cookie:
        headers["cookie"] = f"twenty-session={tokens[who]['session']}"
        headers["origin"] = "http://localhost:38791"
    else:
        headers["authorization"] = f"Bearer {tokens[who]['token']}"
    request = urllib.request.Request(f"http://127.0.0.1:38791/api/{name}", json.dumps(body).encode(), headers)
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            answer = json.load(response)
    except urllib.error.HTTPError as error:
        sys.exit(f"{stage}: {name} answered {error.code}: {error.read().decode()[:500]}")
    answer.pop("asOf", None)
    return answer

def sql(statement):
    command = ["podman", "exec", os.environ["DB"], "psql", "-h", "127.0.0.1", "-p", "35432", "-U", "postgres",
               "-d", "default", "-XtAq", "-v", "ON_ERROR_STOP=1", "-c", statement]
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout.strip()

def last_change(person):
    return sql(f"SELECT via || ' ' || coalesce(after ->> 'jobTitle', '') FROM scope.history "
               f"WHERE record_id = '{person}' ORDER BY id DESC LIMIT 1")

people = {"object": "person", "fields": ["name", "jobTitle", "updatedAt", "company"], "limit": 200}
by_token = call("records.find", people)
if not by_token["rows"]:
    sys.exit(f"{stage}: records.find found no people: {json.dumps(by_token)[:500]}")
for way, answer in [("a session cookie", call("records.find", people, cookie=True)), ("an API key", call("records.find", people, "key"))]:
    if answer != by_token:
        json.dump([by_token, answer], open(f"{out}/{stage}-differs.json", "w"), indent=1)
        sys.exit(f"{stage}: records.find answers {way} differently from a member's token")
person = by_token["rows"][0]["id"]
title = f"Scope check {stage}"
call("people.update", {"id": person, "ifUpdatedAt": by_token["rows"][0]["updatedAt"], "set": {"jobTitle": title}})
if last_change(person) != f"scope {title}":
    sys.exit(f"{stage}: people.update left no history of its own write: {last_change(person)!r}")
sql(f"UPDATE workspace_snapshot.person SET \"jobTitle\" = 'Twenty {stage}' WHERE id = '{person}'")
if last_change(person) != f"database Twenty {stage}":
    sys.exit(f"{stage}: a write by Twenty left no history: {last_change(person)!r}")
answer = call("records.find", people)
for row in answer["rows"]:
    if row["id"] == person:
        del row["jobTitle"], row["updatedAt"]
json.dump(answer, open(f"{out}/{stage}.json", "w"), indent=1, sort_keys=True)
print(f"{stage}: {len(answer['rows'])} people by token, API key and cookie; people.update and a write by Twenty recorded")
PY
}

ask before
podman run --rm --network host --entrypoint /usr/local/bin/scope \
  -e SCOPE_ADMIN_DATABASE_URL -e SCOPE_DATABASE_PASSWORD_FILE=/run/password \
  -v "$work/server-password:/run/password:ro" "$image" migrate > "$out/new-migrate.log" 2>&1 \
  || { cat "$out/new-migrate.log" >&2; exit 1; }
ask after
if ! cmp -s "$out/before.json" "$out/after.json"; then
  diff "$out/before.json" "$out/after.json" | head -40 >&2
  echo 'after the migration records.find answers differently' >&2
  exit 1
fi
echo "the previous scope api answers the same after this image's migration"
