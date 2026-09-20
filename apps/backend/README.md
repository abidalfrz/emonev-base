# E-Monev Backend

Backend modular E-Monev. Implementasi awal menggunakan penyimpanan in-memory agar
kontrak HTTP dan workflow dapat dijalankan tanpa dependency eksternal. Migration
PostgreSQL di `migrations/` menjadi sumber schema untuk adapter persistence tahap
berikutnya.

```bash
go run ./cmd/api
go test ./...
```

API tersedia di `http://localhost:8080/api/v1` dan health check di
`/health/live` serta `/health/ready`.

Login development:

| Role | Identifier | Password |
|---|---|---|
| Admin | `admin@emonev.local` | `Demo123!` |
| Pimpinan | `pimpinan@emonev.local` | `Demo123!` |
| Satker | `satker@emonev.local` | `Demo123!` |

