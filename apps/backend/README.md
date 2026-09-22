# E-Monev Backend

Backend Go E-Monev menggunakan SQLite persisten. Runtime menyimpan state domain, session, version history, dan audit pada file yang ditentukan `DATABASE_PATH`.

## Development

```bash
cp .env.example .env
set -a; source .env; set +a
go run ./cmd/migrate up
go run ./cmd/api
```

API tersedia di `http://127.0.0.1:8080/api/v1`; health check di `/health`, `/health/live`, dan `/health/ready`.

Akun development memakai password dari `DEMO_PASSWORD` saat database pertama kali dibuat:

- `admin@emonev.local`
- `pimpinan@emonev.local`
- `satker@emonev.local`

## Verification

```bash
go test ./...
go run ./cmd/migrate status
```

Panduan VM lengkap tersedia di `../../docs/DEPLOY_ORACLE_LINUX.md`.
