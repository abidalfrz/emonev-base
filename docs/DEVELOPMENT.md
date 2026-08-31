# LOCAL DEVELOPMENT GUIDE — BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**Repository Style:** Monorepo  
**Version:** 1.2  
**Last Updated:** 30 Agustus 2026  
**Status:** Baseline Development Contract  

---

## 1. Tujuan

Dokumen ini menetapkan target pengalaman local development untuk frontend Next.js dan backend Go.

Struktur utama:

```text
apps/frontend/  → Next.js + TypeScript
apps/backend/   → Go REST API dan worker
api/            → OpenAPI contract bersama
docs/           → dokumentasi product dan engineering
design-system/  → token dan aturan UI/UX lintas halaman
.opencode/      → local agent skills, termasuk ui-ux-pro-max
```

Frontend telah di-scaffold pada `apps/frontend`. Backend tetap dimulai setelah Frontend Preview Approval Gate.

---

## 2. Prasyarat

Developer membutuhkan:

- Git.
- Docker Desktop/compatible Docker Engine dengan Compose.
- Node.js versi yang dipin project.
- `npm` versi yang dipin project.
- Go versi yang dipin project.
- Browser modern.

Versi runtime tidak ditulis sebagai “latest”. Project harus menyediakan file pin seperti:

```text
.nvmrc atau .tool-versions
packageManager pada package.json
go.mod
```

CI menggunakan versi yang sama.

---

## 3. Repository Layout

```text
/
├── AGENTS.md
├── README.md
├── compose.yaml
├── .env.example
├── pnpm-workspace.yaml
├── apps/
│   ├── frontend/
│   │   ├── app/
│   │   ├── src/
│   │   ├── public/
│   │   ├── package.json
│   │   └── .env.example
│   └── backend/
│       ├── cmd/
│       │   ├── api/
│       │   ├── worker/
│       │   └── migrate/
│       ├── internal/
│       ├── migrations/
│       ├── tests/
│       ├── go.mod
│       └── .env.example
├── api/
│   └── openapi.yaml
├── design-system/
│   └── e-monev/
│       ├── MASTER.md
│       └── pages/
├── docs/
├── scripts/
├── deployments/
└── test/
```

`api/openapi.yaml` berada di root agar dapat digunakan frontend, backend, CI, dan documentation tooling.

Untuk pekerjaan frontend, agent wajib mengikuti `AGENTS.md`, membaca skill
`.opencode/skills/ui-ux-pro-max/SKILL.md`, lalu menerapkan
`design-system/e-monev/MASTER.md` dan `docs/UI_UX_GUIDELINES.md`.

---

## 4. Local Services

Docker Compose menyediakan dependency, bukan harus menjalankan source frontend/backend di container selama development.

```text
postgres   → transactional database
minio      → S3-compatible object storage
redis      → optional profile
```

Suggested ports:

| Service | Port |
|---|---:|
| Frontend | 3000 |
| Backend API | 8080 |
| PostgreSQL | 5432 |
| MinIO API | 9000 |
| MinIO Console | 9001 |
| Redis optional | 6379 |

Port dapat diubah melalui environment variable.

---

## 5. First-time Setup

Untuk Phase 1–6 frontend preview, backend, Docker, PostgreSQL, dan MinIO tidak
diperlukan. Jalankan:

```powershell
npm --prefix apps/frontend install
npm run dev
```

Workflow lengkap berikut berlaku setelah Phase 6 disetujui dan backend tersedia.

Target workflow:

```powershell
Copy-Item .env.example .env
docker compose up -d postgres minio
npm --prefix apps/frontend install
Set-Location apps/backend
go mod download
go run ./cmd/migrate up
go run ./cmd/migrate seed
```

Kemudian jalankan frontend dan backend di terminal terpisah.

Perintah sebenarnya harus diverifikasi setelah scaffold dibuat. README harus mengikuti command yang benar-benar tersedia.

---

## 6. Menjalankan Backend

Dari root:

```powershell
Set-Location apps/backend
go run ./cmd/api
```

Expected behavior:

- API aktif pada `http://localhost:8080`.
- Business API tersedia di `/api/v1`.
- Liveness pada `/health/live`.
- Readiness pada `/health/ready`.
- Structured developer log tampil di terminal.

Worker dapat dijalankan terpisah jika sudah dipisahkan:

```powershell
go run ./cmd/worker
```

Pada tahap awal, worker dapat berjalan dalam process API dengan feature flag local.

---

## 7. Menjalankan Frontend

Dari root:

```powershell
npm run dev
```

Frontend tersedia pada:

```text
http://localhost:3000
```

### Local Authentication Experience

Untuk Phase 1–6, frontend tetap memakai mock auth adapter, tetapi alur browser harus
menyerupai production:

1. Buka `/`; anonymous diarahkan ke `/login`.
2. Login memakai kredensial akun demo Satker, Pimpinan, atau Admin.
3. Role ditentukan akun dan diarahkan ke `/satker`, `/pimpinan`, atau `/admin`.
4. Tidak ada role switcher di header; gunakan Logout untuk menguji akun lain.
5. Direct access tanpa session diarahkan ke login; cross-role access menampilkan Forbidden.

Kredensial demo harus berada pada fixture/config development yang terdokumentasi dan
tidak digunakan pada production. Jangan menyamakan persistence mock di browser dengan
secure cookie session. `HttpAuthAdapter` kemudian mengganti mock adapter pada Phase 8
tanpa mengubah komponen login dan shell.

| Role | Identifier | Password |
|---|---|---|
| Satker | `satker@emonev.local` | `Demo123!` |
| Pimpinan | `pimpinan@emonev.local` | `Demo123!` |
| Admin | `admin@emonev.local` | `Demo123!` |

Frontend SEBAIKNYA memanggil `/api/v1` melalui same-origin rewrite/proxy ke backend local agar cookie session dan CSRF lebih mudah dikelola.

Jika direct cross-origin digunakan:

- Backend CORS hanya mengizinkan origin frontend local.
- Request memakai credentials.
- Cookie dan CSRF tetap dikonfigurasi aman.

---

## 8. Environment Variables

### Root/Compose

```text
POSTGRES_DB
POSTGRES_USER
POSTGRES_PASSWORD
POSTGRES_PORT
MINIO_ROOT_USER
MINIO_ROOT_PASSWORD
MINIO_API_PORT
MINIO_CONSOLE_PORT
```

### Backend

```text
APP_ENV
APP_NAME
HTTP_HOST
HTTP_PORT
PUBLIC_BASE_URL
DATABASE_URL
DATABASE_MAX_OPEN_CONNS
DATABASE_MAX_IDLE_CONNS
SESSION_COOKIE_NAME
SESSION_IDLE_TTL
SESSION_ABSOLUTE_TTL
SESSION_COOKIE_SECURE
CSRF_SECRET
PASSWORD_PEPPER
OBJECT_STORAGE_ENDPOINT
OBJECT_STORAGE_REGION
OBJECT_STORAGE_BUCKET
OBJECT_STORAGE_ACCESS_KEY
OBJECT_STORAGE_SECRET_KEY
OBJECT_STORAGE_USE_PATH_STYLE
LOG_LEVEL
DEPLOYMENT_TIMEZONE
```

### Frontend

```text
NEXT_PUBLIC_API_MODE=mock
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
```

Rules:

- `.env.example` hanya berisi nama variable dan nilai local non-sensitive.
- Secret nyata tidak dikomit.
- `NEXT_PUBLIC_*` tidak boleh berisi secret.
- Production secret berasal dari secret manager/environment deployment.
- Aplikasi gagal cepat jika variable wajib tidak tersedia.

---

## 9. Database Migration

Migration berada di:

```text
apps/backend/migrations/
```

Target command:

```powershell
go run ./cmd/migrate up
go run ./cmd/migrate status
```

Rules:

- Migration production bersifat forward-only.
- Migration diuji pada database kosong dan upgrade dari versi sebelumnya.
- Perubahan schema disertai pembaruan Database Design/OpenAPI jika relevan.
- Jangan mengubah migration yang sudah diterapkan shared environment.
- Buat migration baru untuk koreksi.

### Local Reset

Project SEBAIKNYA menyediakan command reset yang:

- Hanya berjalan saat `APP_ENV=local` atau `test`.
- Menolak host database non-local.
- Memerlukan confirmation eksplisit.
- Menjalankan migration dan seed ulang.

Jangan menggunakan command destructive manual pada database yang targetnya belum diverifikasi.

---

## 10. Seed Data

Seed local/test menyediakan:

- Institution demo.
- Role `SATKER`, `PIMPINAN`, `ADMIN`.
- User demo untuk setiap role.
- Organization hierarchy.
- Fiscal Year dan Period Open.
- Program/Kegiatan/Subkegiatan.
- Indicator dan satuan.
- Target Annual serta Target Periodic/Cumulative.
- Budget V1.
- Monitoring Item dan Draft sample.

Credential demo:

- Tidak ditulis dalam repository sebagai password production.
- Dapat berasal dari environment local atau output seed satu kali.
- Tidak digunakan pada deployed environment.

---

## 11. OpenAPI Workflow

Kontrak:

```text
api/openapi.yaml
```

Perubahan endpoint/schema:

```text
Edit OpenAPI
→ lint/validate
→ update/generate TypeScript client
→ update/generate Go types/interface jika digunakan
→ implement backend
→ implement frontend
→ contract test
```

Generated code disimpan pada path yang ditetapkan project, misalnya:

```text
apps/frontend/src/lib/api/generated/
apps/backend/internal/platform/openapi/generated/
```

Generated file tidak diedit manual.

OpenAPI lint harus memeriksa:

- Valid YAML/OpenAPI.
- `$ref` resolvable.
- `operationId` unik.
- Parameter path lengkap.
- Authentication/mutation requirements.
- Tidak ada enum status lama.

---

## 12. Frontend Development Rules

- Gunakan TypeScript strict.
- Server data melalui typed API client.
- Business rule resmi tidak hanya berada di frontend.
- URL menyimpan filter list/dashboard yang perlu dipertahankan.
- Form menampilkan server field errors.
- Decimal API tetap string sampai diformat/diproses dengan library decimal-safe.
- Action mengikuti `allowedActions` response.
- Semua halaman memiliki loading, empty, error, dan success state.
- Status/severity memakai design token.
- Target arah WCAG AA.

Suggested checks:

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

---

## 13. Backend Development Rules

- Handler hanya parse/map HTTP.
- Application service mengatur use case, authorization, dan transaction.
- Domain layer memuat workflow/calculation invariant.
- Repository query scoped terhadap Organization.
- SQL parameterized.
- Decimal-safe type untuk nilai resmi.
- Timestamp UTC.
- Mutation kritis menghasilkan Audit Event.
- Workflow tidak menggunakan generic status update.
- Error mengikuti API Guidelines.

Suggested checks:

```powershell
go fmt ./...
go vet ./...
go test ./...
go test -race ./...
```

Race test dapat dijalankan pada CI/environment yang mendukung.

---

## 14. Testing Locally

### Unit

Tidak memerlukan dependency eksternal bila memungkinkan.

```powershell
Set-Location apps/backend
go test ./internal/...
```

```powershell
Set-Location apps/frontend
pnpm test
```

### Integration

Gunakan PostgreSQL test instance/container dan migration production yang sama.

Test mencakup:

- Constraint.
- Transaction rollback.
- Organization isolation.
- Workflow and audit.
- Budget/realization versioning.

### End-to-End

Jalankan full stack dan gunakan seed deterministic.

Critical flow:

```text
Admin setup
→ Satker Draft/Submit
→ Pimpinan Request Revision
→ Satker Resubmit
→ Pimpinan Verify
→ Official Report
→ Period Closed
```

---

## 15. Formatting dan Linting

Frontend:

- Formatter/linter dikonfigurasi pada project.
- TypeScript strict dan import rules konsisten.
- Generated API client dikecualikan dari manual style jika diperlukan.

Backend:

- `gofmt` wajib.
- `go vet` wajib.
- Static analysis tambahan ditentukan pada CI.

Dokumentasi:

- Markdown lint jika tooling tersedia.
- OpenAPI lint/validation wajib.

---

## 16. Logging dan Debugging

Local log boleh human-readable; production structured JSON.

Minimum context:

- Request ID.
- Route template.
- Status dan duration.
- User ID jika aman.
- Organization context jika relevan.
- Domain error code.

Jangan log:

- Password.
- Session cookie/token.
- Reset/CSRF token.
- Database/object storage secret.
- Seluruh upload content.

Frontend error report menampilkan Request ID agar dapat ditelusuri pada backend log.

---

## 17. Object Storage Local

MinIO digunakan untuk:

- Institution assets.
- Import files.
- Report files.

Bucket dibuat melalui bootstrap atau startup provisioning idempotent.

Rules:

- Storage key dibuat server.
- File name client disimpan sebagai metadata saja.
- Content type dan size divalidasi.
- File download tetap melewati authorization atau signed URL pendek.

---

## 18. Common Troubleshooting

### Frontend tidak dapat login

Periksa:

- API reachable.
- Proxy/rewrite `/api/v1`.
- Cookie domain/SameSite/Secure local.
- CSRF token.
- CORS jika direct origin.

### Backend gagal start

Periksa:

- Environment variable wajib.
- PostgreSQL ready.
- Migration status.
- Port 8080 tidak digunakan.

### Migration gagal

- Jangan edit migration lama yang sudah diterapkan.
- Periksa versi database.
- Periksa log migration tanpa mengekspos secret.

### MinIO upload gagal

- Endpoint dan credentials local.
- Bucket tersedia.
- Path-style setting.
- File size/type validation.

### Data tidak terlihat

- Organization Scope user.
- Fiscal Year/Period filter.
- Period dan master status.
- Monitoring Item `is_required/status`.

---

## 19. Local Security

- Gunakan credential local terpisah dari production.
- Jangan menyalin database production ke local tanpa sanitization dan authorization.
- Jangan menonaktifkan authorization untuk mempermudah development.
- Feature flag debug tidak boleh mengekspos secret.
- File `.env` masuk `.gitignore`.
- Gunakan HTTPS pada environment shared/staging.

---

## 20. Expected Root Commands

Setelah foundation selesai, root workspace SEBAIKNYA menyediakan command konsisten, misalnya melalui scripts/package tasks:

```text
dev          → menjalankan frontend/backend local
deps:up      → menjalankan PostgreSQL/MinIO
deps:down    → menghentikan dependency
lint         → lint seluruh workspace
test         → test seluruh workspace
build        → build frontend/backend
api:lint     → validasi OpenAPI
db:migrate   → migration up
db:seed      → seed local
```

Nama command final harus didokumentasikan di README dan AGENTS setelah benar-benar dibuat.

---

## 21. Definition of Ready untuk Coding

Sebuah feature siap dikerjakan jika:

- Requirement dan business rule jelas.
- Role/scope jelas.
- Workflow impact jelas.
- Database impact jelas.
- OpenAPI operation/schema tersedia.
- Acceptance criteria/test scenario tersedia.
- Dependency phase selesai.

## 22. Definition of Done

Sebuah feature selesai jika:

- Implementasi frontend/backend sesuai scope.
- Migration tersedia jika perlu.
- OpenAPI sesuai implementasi.
- Authorization dan Organization Scope diuji.
- Loading/error/empty state tersedia.
- Unit/integration/E2E proporsional dengan risiko.
- Lint, test, dan build lulus.
- Audit dibuat jika wajib.
- Dokumentasi diperbarui.
