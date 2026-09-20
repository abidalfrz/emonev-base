#!/usr/bin/env bash
set -euo pipefail

if [[ ${EUID} -ne 0 ]]; then
  echo "Jalankan sebagai root: sudo bash scripts/deploy.sh" >&2
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ "$REPO_ROOT" != "/opt/emonev/source" ]]; then
  echo "Repository harus berada di /opt/emonev/source (saat ini: $REPO_ROOT)." >&2
  exit 1
fi
if [[ ! -f /etc/emonev/backend.env || ! -f /etc/emonev/deploy.env ]]; then
  echo "Jalankan scripts/bootstrap-oracle-linux.sh terlebih dahulu." >&2
  exit 1
fi

set -a
source /etc/emonev/backend.env
source /etc/emonev/deploy.env
set +a
if [[ -z "${EMONEV_DOMAIN:-}" || "$EMONEV_DOMAIN" == "emonev.example.go.id" ]]; then
  echo "Isi EMONEV_DOMAIN nyata di /etc/emonev/deploy.env." >&2
  exit 1
fi
if [[ -z "${DEMO_PASSWORD:-}" || "$DEMO_PASSWORD" == "Demo123!" ]]; then
  echo "Ganti DEMO_PASSWORD di /etc/emonev/backend.env sebelum production." >&2
  exit 1
fi

cd "$REPO_ROOT/apps/backend"
go test ./...
go build -trimpath -ldflags="-s -w" -o /opt/emonev/bin/emonev-api ./cmd/api
go build -trimpath -ldflags="-s -w" -o /opt/emonev/bin/emonev-migrate ./cmd/migrate
/opt/emonev/bin/emonev-migrate up
/opt/emonev/bin/emonev-migrate status

cd "$REPO_ROOT/apps/frontend"
if [[ ! -f .env.production ]]; then cp .env.production.example .env.production; fi
npm ci
npm run lint
npm run typecheck
npm run test
npm run build

install -o root -g root -m 0644 "$REPO_ROOT/deploy/systemd/emonev-backend.service" /etc/systemd/system/emonev-backend.service
install -o root -g root -m 0644 "$REPO_ROOT/deploy/systemd/emonev-frontend.service" /etc/systemd/system/emonev-frontend.service
install -o root -g root -m 0644 "$REPO_ROOT/deploy/systemd/emonev-backup.service" /etc/systemd/system/emonev-backup.service
install -o root -g root -m 0644 "$REPO_ROOT/deploy/systemd/emonev-backup.timer" /etc/systemd/system/emonev-backup.timer
install -o root -g root -m 0644 "$REPO_ROOT/deploy/nginx/emonev.conf" /etc/nginx/conf.d/emonev.conf
sed -i "s/__EMONEV_DOMAIN__/${EMONEV_DOMAIN}/g" /etc/nginx/conf.d/emonev.conf
chown -R emonev:emonev /var/lib/emonev "$REPO_ROOT/apps/frontend/.next/cache"
if [[ -f "$DATABASE_PATH" ]]; then chmod 0640 "$DATABASE_PATH"; fi
chmod 0750 /var/lib/emonev /var/lib/emonev/uploads /var/lib/emonev/backups

systemctl daemon-reload
systemctl enable --now emonev-backend emonev-frontend emonev-backup.timer nginx
systemctl restart emonev-backend emonev-frontend
nginx -t
systemctl reload nginx

curl --fail --silent --show-error http://127.0.0.1:8080/health/ready >/dev/null
curl --fail --silent --show-error --head http://127.0.0.1:3000/login >/dev/null
echo "Deploy selesai: http://${EMONEV_DOMAIN}. Jalankan Certbot setelah DNS mengarah ke VM."
