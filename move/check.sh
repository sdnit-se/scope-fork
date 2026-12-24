#!/bin/bash
# Lints, tests and builds `move`, and then tries the whole program from outside. It needs Bun beside what `try` needs. `check.sh tests` stops after
# the tests, `check.sh trials` does only the last step, and `check.sh kill` only those parts of it that have "kill" in their name. With COMPANY,
# a folder with a company as `start` takes it, that one is moved in the last step too.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "${1:-tests}" = tests ]; then ./try move; fi
if [ "${1:-}" = tests ]; then exit; fi
if [ "${1:-}" = trials ]; then shift; fi
export WORK; WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT; trap 'exit 1' INT TERM
./try postgres 16 & ./try postgres & # Fetching them takes a while where they have never been.
./try blood build moving.main -o "$WORK/move"
./try blood build --dev scope.main -o "$WORK/scope"
prove() { ./try beside bun move/prove/prove.ts "$@"; }
if [ $# != 0 ]; then prove "$@"; exit; fi
# The two parts that cut it off take longest, and none minds the others.
prove 'kill it while it lays' & lays=$!
prove 'kill it while lists' & lists=$!
prove '^(?!kill)'; wait "$lays"; wait "$lists"
