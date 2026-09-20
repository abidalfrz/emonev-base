# Deploy E-Monev — Oracle Linux Server 9.8

Deployment ini memakai SQLite, systemd, Nginx, dan HTTPS Let's Encrypt. PostgreSQL dan Docker tidak diperlukan.

## 1. Siapkan DNS dan clone

Buat A/AAAA record domain menuju IP VM, lalu:

```bash
sudo mkdir -p /opt/emonev
sudo chown "$USER":"$USER" /opt/emonev
git clone <URL_REPOSITORY> /opt/emonev/source
cd /opt/emonev/source
```

## 2. Bootstrap VM

```bash
sudo bash scripts/bootstrap-oracle-linux.sh
```

Script memasang Node.js 24, Go, SQLite CLI, Nginx, Certbot, firewalld, dan policy SELinux. Script juga membuat user `emonev`, `/var/lib/emonev`, serta contoh konfigurasi di `/etc/emonev`.

## 3. Isi konfigurasi

```bash
sudo vi /etc/emonev/backend.env
sudo vi /etc/emonev/deploy.env
```

Wajib diubah:

```env
# /etc/emonev/backend.env
FRONTEND_ORIGIN=https://emonev.domain-anda.go.id
DEMO_PASSWORD=ganti-dengan-password-kuat

# /etc/emonev/deploy.env
EMONEV_DOMAIN=emonev.domain-anda.go.id
CERTBOT_EMAIL=admin@domain-anda.go.id
```

Jangan menambahkan tanda `$`, spasi tanpa quote, atau shell expression pada value environment.

## 4. Build, migration, dan service

```bash
cd /opt/emonev/source
sudo bash scripts/deploy.sh
```

Script menjalankan test backend/frontend, build production, migration SQLite, memasang service systemd dan Nginx, lalu memeriksa health endpoint. Database dibuat di `/var/lib/emonev/emonev.db`.

Cek status:

```bash
sudo systemctl status emonev-backend emonev-frontend nginx
curl http://127.0.0.1:8080/health/live
curl http://127.0.0.1:8080/health/ready
curl -I http://127.0.0.1:3000/login
```

## 5. Aktifkan HTTPS

Setelah DNS sudah mengarah ke VM:

```bash
source /etc/emonev/deploy.env
sudo certbot --nginx -d "$EMONEV_DOMAIN" --redirect -m "$CERTBOT_EMAIL" --agree-tos --no-eff-email
sudo nginx -t
sudo systemctl reload nginx
curl -I "https://$EMONEV_DOMAIN/login"
```

## 6. Login awal

Semua akun memakai nilai `DEMO_PASSWORD` saat database pertama kali dibuat:

- `admin@emonev.local`
- `pimpinan@emonev.local`
- `satker@emonev.local`

Mengubah `DEMO_PASSWORD` setelah database terbentuk tidak mengubah password yang sudah tersimpan. Untuk deployment baru, tetapkan password sebelum menjalankan `deploy.sh` pertama kali.

## 7. Operasi rutin

```bash
# Log
sudo journalctl -u emonev-backend -f
sudo journalctl -u emonev-frontend -f

# Migration
sudo -u emonev env DATABASE_PATH=/var/lib/emonev/emonev.db /opt/emonev/bin/emonev-migrate status
sudo -u emonev env DATABASE_PATH=/var/lib/emonev/emonev.db /opt/emonev/bin/emonev-migrate up

# Backup manual
sudo /opt/emonev/source/scripts/backup-sqlite.sh

# Status backup otomatis
sudo systemctl status emonev-backup.timer
sudo systemctl list-timers emonev-backup.timer
```

Backup harian disimpan di `/var/lib/emonev/backups` dan file lebih dari tujuh hari dihapus otomatis.

## 8. Update aplikasi

```bash
cd /opt/emonev/source
git pull --ff-only
sudo bash scripts/deploy.sh
```

Migration dijalankan sebelum backend restart. Jangan menyalin file database saat backend aktif; gunakan `backup-sqlite.sh` agar snapshot konsisten dalam mode WAL.
