#!/usr/bin/env bash
# usage: verify-image.sh <image podman holds>
set -euo pipefail
image=$1 server=kleer-tls-$$ tls=$(mktemp -d)
trap 'podman rm -fvt0 "$server" >/dev/null 2>&1 || true; rm -rf "$tls"' EXIT

podman run --rm --pull=never --network=none --read-only --cap-drop ALL "$image" --dry-run | grep -F '"skipped":'

# The keys go only to a server with the right certificate.
echo invented > "$tls/key"
echo '127.0.0.1 api.kleer.se' > "$tls/hosts"
for name in api.kleer.se other.example.test; do
  openssl req -x509 -newkey rsa:2048 -nodes -subj / -addext "subjectAltName=DNS:$name" -keyout "$tls/$name.key" -out "$tls/$name.pem" 2>/dev/null
done
chmod -R a+rX "$tls"

# The name in the server's certificate, the roots the job trusts, and what it has to say.
run() {
  podman run -d --name "$server" --network=none -v "$tls:/tls:ro" --entrypoint openssl \
    docker.io/library/postgres:16@sha256:485935f94cc7165afa896978809c37b592dc07f0a37d2c8f645f12412d0212c8 \
    s_server -accept 443 -www -cert "/tls/$1.pem" -key "/tls/$1.key" >/dev/null
  timeout 30 sh -c "until podman logs $server 2>/dev/null | grep -q ACCEPT; do sleep 0.1; done"
  said=$(podman run --rm --pull=never --network="container:$server" --read-only --cap-drop ALL -v "$tls:/tls:ro" -v "$tls/hosts:/etc/hosts:ro" \
    -e SSL_CERT_FILE="$2" -e SCOPE_KLEER_API_KEY_FILE=/tls/key -e SCOPE_KLEER_TWENTY_API_KEY_FILE=/tls/key \
    -e SCOPE_TWENTY_ORIGIN=https://crm.example.test "$image" --dry-run 2>&1) || true
  echo "$said"
  grep -qF "$3" <<< "$said"
  podman rm -fvt0 "$server" >/dev/null
}
run api.kleer.se /etc/ssl/certs/ca-certificates.crt 'self-signed certificate'
run other.example.test /tls/other.example.test.pem 'hostname mismatch'
run api.kleer.se /tls/api.kleer.se.pem 'is not what this job reads'
