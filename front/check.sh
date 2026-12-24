#!/usr/bin/env bash
# Checks, tests and builds the front end. `check.sh 2/3` does the second of three parts, so that three machines can share it.
set -euo pipefail
cd "$(dirname "$0")"
part=${1:-1/1}
# The tests are divided evenly. Of the steps that cannot be, the first belongs to part 1, the second to part 2, and round again.
here() { (( ($1 - 1) % ${part#*/} + 1 == ${part%/*} )); }

bun install --frozen-lockfile
if here 1; then bun run lint; bun run typecheck; fi
if here 2; then bun run build; fi
bun run test:packages --shard="$part"
bun run test --shard="$part"
