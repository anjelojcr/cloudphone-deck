#!/usr/bin/env bash
# Optional helper: injects a local host Root CA (e.g. corporate proxy or antivirus HTTPS CA)
# into running Redroid Android containers' System CA store (/system/etc/security/cacerts).
# Usage: ./install-host-ca.sh /path/to/root-ca.crt
set -euo pipefail

SRC_CERT="${1:-${HOST_CA_CERT:-}}"
if [ -z "$SRC_CERT" ] || [ ! -f "$SRC_CERT" ]; then
  echo "Usage: $0 /path/to/root-ca.crt"
  exit 1
fi

mkdir -p /var/lib/proteomesh/cacerts
HASH=$(openssl x509 -inform PEM -subject_hash_old -in "$SRC_CERT" -noout)
CERT_FILE="/var/lib/proteomesh/cacerts/${HASH}.0"
cp "$SRC_CERT" "$CERT_FILE"
chmod 644 "$CERT_FILE"
echo "Generated Pure-PEM Android System CA: $CERT_FILE"

for c in $(docker ps -a --format "{{.Names}}"); do
  docker cp "$CERT_FILE" "${c}:/system/etc/security/cacerts/${HASH}.0"
  if docker ps --format "{{.Names}}" | grep -qx "$c"; then
    docker exec "$c" chmod 644 "/system/etc/security/cacerts/${HASH}.0" || true
    docker exec "$c" chown 0:0 "/system/etc/security/cacerts/${HASH}.0" || true
  fi
  echo "Installed System CA ${HASH}.0 into $c"
done
