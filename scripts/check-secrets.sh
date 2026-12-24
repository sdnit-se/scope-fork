#!/usr/bin/env bash
# usage: check-secrets.sh [SINCE]: looks for secrets in every commit after SINCE, or after the release of Twenty that this began with

set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

since=${1:-$(git describe --tags --abbrev=0 --match 'twenty/v*')}
log=$(mktemp)
trap 'rm -f "$log"' EXIT

if [ "$(git rev-list --count "$since..HEAD")" = 0 ]; then echo "No commit after $since"; exit; fi
echo "Scanning every commit since $since"
gitleaks git --log-opts="--remerge-diff $since..HEAD" --redact --verbose --no-banner --no-color 2>&1 | tee "$log"

# gitleaks also reports success when git failed or named no commits.
if grep -q ' ERR ' "$log" || ! grep -qE ' [1-9][0-9]* commits scanned' "$log"; then
  echo "::error::gitleaks did not scan the commits since $since"
  exit 1
fi
