#!/usr/bin/env bash
# Checks, tests and builds the front end. `check.sh 2/3` does the second of three parts, so that several machines can share it, and
# `check.sh types` only sees whether the screens still fit the server and have words for all of it, which is all that a change to the server can break.
set -euo pipefail
cd "$(dirname "$0")"
part=${1:-1/1}
# The tests are divided evenly. Of the steps that cannot be, the first belongs to part 1, the second to part 2, and round again.
here() { (( ($1 - 1) % ${part#*/} + 1 == ${part%/*} )); }

../try types & # It takes a while where nobody has met this server before.
bun install --frozen-lockfile
wait $!
if [ "$part" = types ]; then bun run typecheck; bun run test src/areas/__tests__/every-word.test.ts; exit; fi
if here 1; then bun run lint; bun run typecheck; fi
if here 2; then bun run build; fi
../try once front/packages front/bun.lock front/tsconfig.base.json -- bash -c "cd front && bun run test:packages --shard=$part"
bun run test --shard="$part"
