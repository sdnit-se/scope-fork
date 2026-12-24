#!/usr/bin/env bash
# Starts the image as production does, beside an empty PostgreSQL, and tries it from outside.
# usage: verify-image.sh <image podman holds> <commit it is made from> <folder for logs>
set -euo pipefail
image=$1 commit=$2 logs=$3 pod=scope-verify-$$ port=$((20000 + RANDOM % 12000)) word=$(openssl rand -hex 32); mkdir -p "$logs"
trap 'podman logs "$pod-scope" > "$logs/scope.log" 2>&1 || true; podman pod rm -ft0 "$pod" >/dev/null 2>&1 || true' EXIT
scope() { podman run --pull=never --pod "$pod" --read-only --cap-drop ALL --memory 1g -e SCOPE_DATABASE_URL='postgres://postgres@127.0.0.1:5432/postgres?sslmode=disable' -e SCOPE_SECRET="$word" -e SCOPE_ADDRESS=https://crm.example.test "$@"; }
podman pod create --name "$pod" --publish "127.0.0.1:$port:8791" >/dev/null
podman run -d --pod "$pod" --name "$pod-postgres" --tmpfs /var/lib/postgresql -e POSTGRES_HOST_AUTH_METHOD=trust \
  docker.io/library/postgres:19@sha256:a3b48114862b375a73475637947e96ac529f8833eb805f85e9b3c7257e5f03e8 >/dev/null

# It waits for the database by itself, and is ready when it has made it its own.
scope -d --name "$pod-scope" "$image" >/dev/null
get() { curl -fsS --max-time 10 "http://127.0.0.1:$port$1" "${@:2}"; }
timeout 90 sh -c "until curl -fso /dev/null http://127.0.0.1:$port/readyz; do sleep 0.2; done"
get /version | jq -e --arg commit "$commit" '.revision == $commit'

# The front end, a page of it that is no file, and a file that the page asks for. What is not there is not there.
page=$(get /objects/companies); grep -q '<div id="root">' <<< "$page"
file=$(grep -oE '/assets/index-[^"]+\.js' <<< "$page" | head -1); get "$file" -o /dev/null -w '%{content_type} %{size_download}\n' | tee /dev/stderr | grep -q javascript
[ "$(curl -so /dev/null -w '%{http_code}' "http://127.0.0.1:$port/assets/gone.js")" = 404 ]

# Somebody with the database lets themselves in, and nobody else gets in.
key=$(scope --rm "$image" key verify owner 2>/dev/null)
asked() { curl -sS --max-time 10 "http://127.0.0.1:$port/do" -H 'content-type: application/json' "$@" --data '{"steps":[{"do":"me"}]}'; }
asked -H "authorization: Bearer $key" | jq -e '.answers[0].roles == ["owner"]'
asked | jq -e '.code == "signed-out"'

# Settings are filled in from files. Those of a copy lead to a world that is pretended, which is in the image too.
folder=$(mktemp -d); echo Europe/Stockholm > "$folder/zone"; chmod -R a+rX "$folder"
scope --rm -v "$folder:/settings:ro" "$image" fill /settings | grep '^1 settings'; rm -r "$folder"
podman run -d --pull=never --pod "$pod" --read-only --cap-drop ALL -e STAND_HTTP=40101 -e STAND_CONTROL=40105 --entrypoint /usr/local/bin/stand --name "$pod-stand" "$image" /srv/world.json >/dev/null
timeout 10 sh -c "until podman logs $pod-stand 2>/dev/null | grep '\"http\"'; do sleep 0.1; done"

# `move` is there too, and says what it can do.
said=$(scope --rm --entrypoint /usr/local/bin/move "$image" 2>&1) && exit 1 || [ $? = 2 ]; grep -q 'move hand' <<< "$said"

# It ends by itself when it is asked to, and starts again on what it has made.
podman stop -t 30 "$pod-scope" >/dev/null; [ "$(podman inspect "$pod-scope" --format '{{.State.ExitCode}}')" = 0 ]
podman start "$pod-scope" >/dev/null; timeout 30 sh -c "until curl -fso /dev/null http://127.0.0.1:$port/readyz; do sleep 0.2; done"
