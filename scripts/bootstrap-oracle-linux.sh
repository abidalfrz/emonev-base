#!/usr/bin/env bash
set -euo pipefail

if [[ ${EUID} -ne 0 ]]; then
  echo "Jalankan sebagai root: sudo bash scripts/bootstrap-oracle-linux.sh" >&2
  exit 1
fi

GO_VERSION="${GO_VERSION:-1.24.7}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARCH="$(uname -m)"
case "$ARCH" in
  x86_64) GO_ARCH=amd64 ;;
  aarch64) GO_ARCH=arm64 ;;
  *) echo "Arsitektur tidak didukung: $ARCH" >&2; exit 1 ;;
esac

dnf install -y oracle-epel-release-el9
dnf install -y git curl tar gzip rsync nginx sqlite firewalld policycoreutils-python-utils certbot python3-certbot-nginx

NODE_SETUP="$(mktemp)"
curl -fsSL https://rpm.nodesource.com/setup_24.x -o "$NODE_SETUP"
bash "$NODE_SETUP"
rm -f "$NODE_SETUP"
dnf install -y nodejs

if ! command -v go >/dev/null 2>&1 || [[ "$(go env GOVERSION)" != "go${GO_VERSION}" ]]; then
  GO_ARCHIVE="$(mktemp --suffix=.tar.gz)"
  curl -fsSL "https://go.dev/dl/go${GO_VERSION}.linux-${GO_ARCH}.tar.gz" -o "$GO_ARCHIVE"
  rm -rf /usr/local/go
  tar -C /usr/local -xzf "$GO_ARCHIVE"
  rm -f "$GO_ARCHIVE"
  ln -sfn /usr/local/go/bin/go /usr/local/bin/go
  ln -sfn /usr/local/go/bin/gofmt /usr/local/bin/gofmt
fi

id emonev >/dev/null 2>&1 || useradd --system --home-dir /var/lib/emonev --shell /sbin/nologin emonev
install -d -o emonev -g emonev -m 0750 /var/lib/emonev /var/lib/emonev/uploads /var/lib/emonev/backups
install -d -o root -g emonev -m 0750 /etc/emonev
install -d -o root -g root -m 0755 /opt/emonev/bin

if [[ ! -f /etc/emonev/backend.env ]]; then
  install -o root -g emonev -m 0640 "$REPO_ROOT/apps/backend/.env.example" /etc/emonev/backend.env
  sed -i \
    -e 's/^APP_ENV=.*/APP_ENV=production/' \
    -e 's#^DATABASE_PATH=.*#DATABASE_PATH=/var/lib/emonev/emonev.db#' \
    -e 's#^UPLOAD_DIR=.*#UPLOAD_DIR=/var/lib/emonev/uploads#' \
    -e 's/^SESSION_COOKIE_SECURE=.*/SESSION_COOKIE_SECURE=true/' \
    -e 's#^IMPORT_TEMPLATE_PATH=.*#IMPORT_TEMPLATE_PATH=/opt/emonev/source/outputs/e-monev-implementation/e-monev-import-template.xlsx#' \
    /etc/emonev/backend.env
fi

if [[ ! -f /etc/emonev/deploy.env ]]; then
  install -o root -g root -m 0600 "$REPO_ROOT/.env.example" /etc/emonev/deploy.env
fi

setsebool -P httpd_can_network_connect 1
systemctl enable --now firewalld
firewall-cmd --permanent --add-service=http
firewall-cmd --permanent --add-service=https
firewall-cmd --reload

echo "Bootstrap selesai. Edit /etc/emonev/backend.env dan /etc/emonev/deploy.env sebelum menjalankan scripts/deploy.sh."
