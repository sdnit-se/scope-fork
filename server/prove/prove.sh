#!/bin/bash
# Builds Scope and tries the whole program from outside, and then the letters that it sends. `prove.sh PART` tries only the parts with that in
# their name, and `prove.sh letters` only the letters.
set -euo pipefail
cd "$(dirname "$0")/../.."
export WORK SSL_CERT_FILE; WORK=$(mktemp -d); trap '[ ! -e "$WORK/image" ] || docker rmi "$(< "$WORK/image")" >/dev/null; rm -rf "$WORK"' EXIT; trap 'exit 1' INT TERM
./try postgres
# The last release that this one comes after, from its image, since somebody may be running that.
published() {
  local image commit
  for commit in $({ base=$(git merge-base HEAD origin/main) && git rev-list --first-parent --max-count=40 "$base"; } 2>/dev/null); do
    image=ghcr.io/sdnit-se/scope/scope:$commit; docker pull --quiet "$image" &>/dev/null || continue
    echo "$image" > "$WORK/image"
    printf '#!/bin/sh\nexec docker run --rm --network host -e SCOPE_DATABASE_URL -e SCOPE_SECRET -e SCOPE_ADDRESS -e SCOPE_LISTEN %s "$@"\n' "$image" > "$WORK/before"
    chmod +x "$WORK/before"; return
  done
}
if [ "${1:-}" != letters ]; then published & fetched=$!; fi
# On main it is built as it goes out, and elsewhere in a sixth of the time.
if [ "${GITHUB_REF:-}" = refs/heads/main ]; then ./try blood build scope.main -o "$WORK/scope"; else ./try program server "$WORK/scope"; fi
# The next release, and one that this one cannot work beside: a new kind, better words for a field, and a step in SQL that takes long. Only two
# parts want them.
case "a slow world, an upgrade while people work" in *"${1:-}"*)
  mkdir "$WORK/later"; cp -R --reflink=auto try workspace.blood package.lock blood-lint.json move server stand "$WORK/later"
  stores=$(./try stores) later=$("$WORK/later/try" stores)
  if [ -e "$stores/scope" ]; then mkdir -p "$later"; cp -R --reflink=auto "$stores"/{of,scope} "$later"; fi
  ( cd "$WORK/later"; git init -q; cp server/prove/next.txt server/next.blood
    sed -i 's|^    b.area("ground", ground)?|&\n    b.area("next", next_release)?|' server/main.blood
    sed -i 's|"Street", .Text|"Street and number", .Text|' server/customers/customers.blood
    ./try program server "$WORK/next"
    sed -i 's|breaks: false|breaks: true|; s|"boat.named|"boat.named.again|g; s|pg_sleep(0)|pg_sleep(11)|' server/next.blood
    ./try program server "$WORK/breaking" ) ;;
esac
# The screens, and what tries the program, are written against the types that the server gives.
./try types "$WORK/scope"
cd server
( cd client && bun install --silent --frozen-lockfile && ./node_modules/.bin/tsc -p . )
SSL_CERT_FILE=$WORK/cert.pem; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost -out "$SSL_CERT_FILE" -keyout "$SSL_CERT_FILE.key" 2>/dev/null
wait ${fetched:-} || true
if [ "${1:-}" = letters ]; then set --; else
# On four cores, as a small server has. Blood gives a program more threads on a large machine, which hides that it asks for too many.
first=$((RANDOM % ($(nproc) > 4 ? $(nproc) - 3 : 1)))
taskset --cpu-list $first-$((first + 3)) bun prove/prove.ts "$@"
fi
if [ $# = 0 ]; then cd ..; ./try program stand "$WORK/stand"; bun server/letters/prove.ts; fi
