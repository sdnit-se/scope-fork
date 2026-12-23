#!/usr/bin/env bash
# usage: verify-image.sh <image podman holds> <commit it was built from>
set -euo pipefail
image=$1 commit=$2

diff - <(podman image inspect "$image" | jq -c '.[0].Config | {User, Entrypoint, Cmd, WorkingDir,
  Env: [.Env[] | select(startswith("SCOPE_REVISION="))],
  Labels: [.Labels["org.opencontainers.image.source", "org.opencontainers.image.revision"]]}') <<EOF
{"User":"1000","Entrypoint":["/app/entrypoint.sh"],"Cmd":["node","dist/main","--upgrade"],"WorkingDir":"/app/packages/twenty-server","Env":["SCOPE_REVISION=$commit"],"Labels":["https://github.com/sdnit-se/scope","$commit"]}
EOF

podman run --rm --pull=never --network=none --read-only --user 0 --entrypoint sh "$image" -ec '
  node --version
  for tool in sh psql curl jq scope sortera /app/upgrade-gate.sh; do command -v "$tool"; done
  status=0
  grep -rliE "@license[[:space:]]+enterprise" /app || status=$?
  test "$status" = 1
'
