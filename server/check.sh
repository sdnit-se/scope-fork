#!/bin/bash
# Checks all of the server: lint and tests, and then a release build that is tried from outside. It needs Bun beside what `try` needs.
# `check.sh kill` does only the parts of the last step that have "kill" in their name.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ $# != 0 ]; then exec server/prove/prove.sh "$@"; fi
./try postgres & # Fetching it takes a while where it has never been.
./try server
wait
./try once server ':!*_tests.blood' -- server/prove/prove.sh
