#!/bin/bash
# Tries letters from outside, through the mail servers of `stand`. It needs Bun and Python 3 beside what `try` needs.
set -euo pipefail
cd "$(dirname "$0")/../.."
export WORK SSL_CERT_FILE; WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT; trap 'exit 1' INT TERM
./try postgres
./try blood build scope.main -o "$WORK/scope"
./try types "$WORK/scope"
./try blood build --dev stand.main -o "$WORK/stand"
SSL_CERT_FILE=$WORK/cert.pem; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost -out "$SSL_CERT_FILE" -keyout "$SSL_CERT_FILE.key" 2>/dev/null
bun server/letters/prove.ts
