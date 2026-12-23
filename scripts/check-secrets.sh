#!/usr/bin/env bash

set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

release=$(git describe --tags --abbrev=0 --match 'twenty/v*')
log=$(mktemp)
trap 'rm -f "$log"' EXIT

echo "Scanning every commit since $release"
gitleaks git --log-opts="--remerge-diff $release..HEAD" --redact --verbose --no-banner --no-color 2>&1 | tee "$log"

# gitleaks also reports success when git failed or named no commits.
if grep -q ' ERR ' "$log" || ! grep -qE ' [1-9][0-9]* commits scanned' "$log"; then
  echo "::error::gitleaks did not scan the commits since $release"
  exit 1
fi
