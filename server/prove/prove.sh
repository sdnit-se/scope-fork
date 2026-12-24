#!/bin/bash
# Builds Scope and tries the whole program from outside.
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
published & fetched=$!
# On main it is built as it goes out, and elsewhere in a sixth of the time. What has been built of the same files is kept for a day.
how=--dev; if [ "${GITHUB_REF:-}" = refs/heads/main ]; then how=--release; fi
made_of() { { echo $how; blood --version; git ls-files -z --cached --others --exclude-standard -- server move stand workspace.blood package.lock ':!*_tests.blood' ':!server/prove/*.ts' | xargs -0 sha256sum 2>&1; } | sha256sum | cut -c1-16; }
all=${XDG_CACHE_HOME:-$HOME/.cache}/scope-prove files=$(made_of); mkdir -p "$all/$files"; find "$all" -mindepth 1 -maxdepth 1 -mmin +1440 -exec rm -rf {} +
have() { ln -s "$all/$files/$1" "$WORK/$1"; [ -e "$WORK/$1" ] || { rm "$WORK/$1"; false; }; }
keep() { if [ "$files" = "$(made_of)" ]; then cp "$WORK/$1" "$all/$files/$1.$$"; mv "$all/$files/$1.$$" "$all/$files/$1"; fi; } # Somebody may have gone on writing meanwhile.
have scope || { ./try blood build $how scope.main -o "$WORK/scope"; keep scope; }
# The next release, and one that this one cannot work beside: a new kind, better words for a field, and a step in SQL that takes long.
later() {
  mkdir -p "$WORK/later/.blood/stores"; cp -R --reflink=auto .blood/pkgs "$WORK/later/.blood"; [ ! -e .blood/stores/scope ] || cp -R --reflink=auto .blood/stores/scope "$WORK/later/.blood/stores"
  cp -R try blood-lint.json workspace.blood package.lock move server stand "$WORK/later"
  ( cd "$WORK/later"; cp server/prove/next.txt server/next.blood
    sed -i 's|^    b.area("ground", ground)?|&\n    b.area("next", next_release)?|' server/main.blood
    sed -i 's|"Street", .Text|"Street and number", .Text|' server/customers/customers.blood
    ./try blood build --dev scope.main -o "$WORK/next"
    sed -i 's|breaks: false|breaks: true|; s|"boat.named|"boat.named.again|g; s|pg_sleep(0)|pg_sleep(11)|' server/next.blood
    ./try blood build --dev scope.main -o "$WORK/breaking" )
  keep next; keep breaking
}
# Only two parts want these.
case "a slow world, an upgrade while people work" in *"${1:-}"*) { have next && have breaking; } || later ;; esac
# The screens, and what tries the program, are written against the types that the server gives.
./try types "$WORK/scope"
cd server
( cd client && bun install --silent --frozen-lockfile && ./node_modules/.bin/tsc -p . )
SSL_CERT_FILE=$WORK/cert.pem; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost -out "$SSL_CERT_FILE" -keyout "$SSL_CERT_FILE.key" 2>/dev/null
wait $fetched || true
# On four cores, as a small server has. Blood gives a program more threads on a large machine, which hides that it asks for too many.
first=$((RANDOM % ($(nproc) > 4 ? $(nproc) - 3 : 1)))
taskset --cpu-list $first-$((first + 3)) bun prove/prove.ts "$@"
