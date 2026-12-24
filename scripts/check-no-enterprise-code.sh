#!/usr/bin/env bash
# usage: check-no-enterprise-code.sh [SINCE]: whether a file that has changed after SINCE, or on this branch, carries the Enterprise licence header

set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

marked=$(git diff "${1:-origin/main}...HEAD" -- ':!LICENSE' | awk '/^\+\+\+ /{file=substr($0, 7)} tolower($0) ~ /^\+.*@license[ \t]+enterprise/{print file}' | sort -u)
if [ -z "$marked" ]; then exit; fi
echo "::error::These files carry the Enterprise licence header, and none may:"
echo "$marked"
exit 1
