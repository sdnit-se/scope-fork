#!/usr/bin/env bash
# usage: check-secrets.sh [SINCE]: looks for secrets in every commit after SINCE, or after the release of Twenty that this began with

set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

since=${1:-$(git describe --tags --abbrev=0 --match 'twenty/v*')}
log=$(mktemp)
trap 'rm -f "$log"' EXIT
leaks() { gitleaks "$@" --redact --verbose --no-banner --no-color; }

commits=$(git rev-list --count --no-merges "$since..HEAD") merges=$(git rev-list --merges "$since..HEAD")
if [ "$commits" = 0 ] && [ -z "$merges" ]; then echo "No commit after $since"; exit; fi
echo "Scanning every commit since $since"

# What a merge itself wrote are the lines that none of the commits it joins has. Git's own --remerge-diff would show them too, but in a clone
# without all blobs it asks the server for files that it has just made up.
for merge in $merges; do
  echo "The merge $merge"
  git show --format= --diff-merges=combined "$merge" > "$log"
  sed -n 's/^++//p' "$log" | leaks stdin
done

if [ "$commits" = 0 ]; then exit; fi
leaks git --log-opts="--no-merges $since..HEAD" 2>&1 | tee "$log"

# gitleaks also reports success when git failed or named no commits.
if grep -q ' ERR ' "$log" || ! grep -qE ' [1-9][0-9]* commits scanned' "$log"; then
  echo "::error::gitleaks did not scan the commits since $since"
  exit 1
fi
