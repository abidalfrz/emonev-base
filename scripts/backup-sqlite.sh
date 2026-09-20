#!/usr/bin/env bash
set -euo pipefail
set -a
source /etc/emonev/backend.env
set +a
BACKUP_DIR="${BACKUP_DIR:-/var/lib/emonev/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"
install -d -o emonev -g emonev -m 0750 "$BACKUP_DIR"
TARGET="$BACKUP_DIR/emonev-$(date -u +%Y%m%dT%H%M%SZ).db"
sqlite3 "$DATABASE_PATH" ".timeout 5000" ".backup '$TARGET'"
chown emonev:emonev "$TARGET"
chmod 0640 "$TARGET"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'emonev-*.db' -mtime "+$RETENTION_DAYS" -delete
echo "$TARGET"
