#!/usr/bin/env bash
# usage: smoke.sh <image podman holds> <new directory for logs>
set -euo pipefail
image=$1 out=$2
name=twenty-smoke-$$
mkdir -p "$out"
cleanup() {
  for container in server worker; do
    if podman container exists "$name-$container"; then
      podman logs "$name-$container" > "$out/$container.log" 2>&1 || true
    fi
  done
  podman rm -fv "$name-failed" "$name-worker" "$name-server" "$name-db" "$name-redis" >/dev/null 2>&1 || true
}
trap cleanup EXIT

secret=$(openssl rand -hex 32)
podman run -d --network host --name "$name-db" -e POSTGRES_PASSWORD="$secret" -e POSTGRES_DB=default \
  docker.io/library/postgres:16@sha256:485935f94cc7165afa896978809c37b592dc07f0a37d2c8f645f12412d0212c8 \
  -c listen_addresses=127.0.0.1 -c port=15432 >/dev/null
podman run -d --network host --name "$name-redis" \
  docker.io/library/redis:7.4@sha256:e2debfb7956fa12c7ddc79d7e645c8cf26b30c99a6e9161ea9bf4171e1668a5f \
  redis-server --bind 127.0.0.1 --port 16379 >/dev/null
SECONDS=0
until podman exec "$name-db" pg_isready -h 127.0.0.1 -p 15432 -U postgres -d default >/dev/null 2>&1; do
  [ "$SECONDS" -lt 60 ] || { podman logs "$name-db" >&2; echo 'PostgreSQL did not start within a minute (is port 15432 taken?)' >&2; exit 1; }
  sleep 2
done

common=(--network host --pull=never -e NODE_PORT=3000 -e SERVER_URL=http://localhost:3000
  -e PG_DATABASE_URL="postgres://postgres:$secret@localhost:15432/default" -e REDIS_URL=redis://localhost:16379 -e STORAGE_TYPE=local
  -e APP_SECRET="$secret" -e ENCRYPTION_KEY="$secret" -e EMAIL_DRIVER=logger
  -e TELEMETRY_ENABLED=false -e LOGIC_FUNCTION_TYPE=LOCAL -e DISABLE_CRON_JOBS_REGISTRATION=true)

SECONDS=0
podman run -d --name "$name-server" "${common[@]}" -e DISABLE_DB_MIGRATIONS=false "$image" >/dev/null
until curl -fsS http://localhost:3000/healthz > "$out/healthz.json" 2>/dev/null; do
  [ "$(podman inspect -f '{{.State.Running}}' "$name-server")" = true ] || { echo 'server exited' >&2; exit 1; }
  [ "$SECONDS" -lt 900 ] || { echo 'server not healthy after 15 minutes' >&2; exit 1; }
  sleep 5
done
echo "healthy after $SECONDS s: $(cat "$out/healthz.json")"

podman cp "$name-server:/app/packages/twenty-server/dist/front" "$out/front"
assets=$(curl -fsS http://localhost:3000/ | grep -oE '(src|href)="/assets/[^"]+"' | cut -d'"' -f2 | sort -u)
for asset in $assets; do
  curl -fsS "http://localhost:3000$asset" | cmp - "$out/front$asset" ||
    { echo "served $asset differs" >&2; exit 1; }
done
rm -r "$out/front"
echo "$(wc -w <<< "$assets") front end files served as built, version $(curl -fsS http://localhost:3000/client-config | jq -er .appVersion)"

podman run --rm "${common[@]}" --entrypoint /app/upgrade-gate.sh "$image" | tee "$out/gate.log"
grep -q ' says current;' "$out/gate.log" || { echo "The gate must say current for the image's own target" >&2; exit 1; }

podman run -d --name "$name-worker" "${common[@]}" -e DISABLE_DB_MIGRATIONS=true "$image" node dist/queue-worker/queue-worker >/dev/null
SECONDS=0
until podman logs "$name-worker" 2>&1 | grep -q 'Config variables loaded'; do
  [ "$(podman inspect -f '{{.State.Running}}' "$name-worker")" = true ] || { echo 'worker exited during startup' >&2; exit 1; }
  [ "$SECONDS" -lt 60 ] || { echo 'worker did not initialize within 60 seconds' >&2; exit 1; }
  sleep 2
done
sleep 10
[ "$(podman inspect -f '{{.State.Running}}' "$name-worker")" = true ] || { echo 'worker stopped after startup' >&2; exit 1; }
echo 'worker runs'

for container in server worker; do podman logs "$name-$container" > "$out/$container.log" 2>&1; done
podman rm -f "$name-worker" "$name-server" >/dev/null
podman exec "$name-db" psql -p 15432 -U postgres -d default -Xq -v ON_ERROR_STOP=1 -c \
  "INSERT INTO core.\"upgradeMigration\" (name, status, \"executedByVersion\", \"createdAt\")
   VALUES ('2.52.0_NotInThisImageCommand_1', 'completed', 'smoke-failed-upgrade', now())"
status=0
timeout 300 podman run --rm --name "$name-failed" "${common[@]}" "$image" > "$out/refused.log" 2>&1 || status=$?
{ [ "$status" = 1 ] && grep -q '^Unsupported upgrade starting state' "$out/refused.log"; } ||
  { echo "The image started on a database the gate calls unsupported (status $status, refused.log)" >&2; exit 1; }
echo 'an unsupported database is refused before any migration'
status=0
timeout 300 podman run --rm --name "$name-failed" "${common[@]}" --entrypoint node "$image" dist/main --upgrade > "$out/failed-upgrade.log" 2>&1 || status=$?
[ "$status" = 1 ] || { echo "The server did not exit 1 after a failed upgrade (status $status, failed-upgrade.log)" >&2; exit 1; }
echo 'a failed upgrade stops the server'
