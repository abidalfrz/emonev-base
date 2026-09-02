# ARCHITECTURE — BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**Architecture Style:** Modular Monolith  
**Frontend:** Next.js + TypeScript  
**Backend:** Go REST API  
**Primary Database:** PostgreSQL  
**Version:** 1.3  
**Last Updated:** 30 Agustus 2026  
**Status:** Baseline Architecture  

---

## 1. Tujuan

Dokumen ini menjelaskan arsitektur teknis baseline E-Monev untuk memenuhi kebutuhan dalam `docs/PRD.md` dan istilah dalam `docs/GLOSSARY.md`.

Arsitektur ini dirancang untuk:

- Menjalankan seluruh MVP pada local development dan production.
- Mendukung satu Institution induk per deployment dengan banyak Organization di bawahnya.
- Menjaga isolasi data berdasarkan Organization Scope.
- Menjalankan workflow pelaporan secara konsisten dan auditable.
- Menyimpan target, realisasi periodik/kumulatif, serta versioning pagu.
- Menghasilkan dashboard dan laporan resmi dari data yang sah.
- Menjadi reusable baseline tanpa fork besar untuk setiap instansi.
- Memudahkan coding agent mengembangkan modul secara bertahap dengan batas yang jelas.

---

## 2. Sumber Kebenaran

Urutan dokumen ketika terdapat perbedaan interpretasi:

```text
PRD dan Baseline Design Decisions
→ Business Rules dan Workflow Specification
→ RBAC Specification
→ Architecture
→ API Contract dan Database Design
→ Implementasi
```

Arsitektur tidak boleh mengubah business rule secara diam-diam. Perubahan aturan bisnis harus terlebih dahulu diperbarui pada PRD atau dokumen keputusan terkait.

---

## 3. Architecture Drivers

### Functional Drivers

- Tiga role baseline: `SATKER`, `PIMPINAN`, dan `ADMIN`.
- Organization hierarchy dan organization scope.
- Target, pagu, dan realisasi per tahun/periode.
- Nilai periodik dan kumulatif.
- Workflow Draft sampai Verified.
- Review, revision, verify sebagai keputusan akhir, dan re-open.
- Dashboard Satker dan Pimpinan.
- Import master data.
- Export PDF dan Excel.
- Audit trail append-only.
- Institution profile dan dynamic branding.

### Quality Drivers

- Server-side authorization.
- Transaction integrity.
- Data historis tidak di-overwrite.
- Responsive web dan arah WCAG AA.
- Konfigurasi deployment tanpa perubahan source code besar.
- Backup dan restore yang dapat diuji.
- Automated test untuk aturan kritis.
- Kemudahan deployment dan pemeliharaan oleh tim kecil.

---

## 4. Architecture Principles

1. **Backend adalah otoritas bisnis.** Frontend tidak menjadi sumber kebenaran untuk permission, perhitungan, workflow, atau status.
2. **Modular monolith lebih dahulu.** MVP dibangun sebagai satu aplikasi Go dengan modul terpisah, bukan microservices.
3. **Configuration over customization.** Label, branding, dimension, threshold, hierarchy, dan period cycle disimpan sebagai konfigurasi.
4. **History over overwrite.** Revisi pagu, realisasi, workflow, dan laporan resmi mempertahankan versi sebelumnya.
5. **Organization isolation by default.** Semua query domain yang scoped harus menerima dan memvalidasi organization scope.
6. **Explicit state transitions.** Status tidak boleh diperbarui melalui generic update endpoint.
7. **Database constraints complement validation.** Validasi aplikasi dan constraint database digunakan bersama.
8. **Contract-first integration.** Frontend dan backend berkomunikasi melalui REST API yang didokumentasikan dalam OpenAPI.
9. **Secure defaults.** Session, cookie, upload, logging, dan secrets menggunakan konfigurasi aman sejak awal.
10. **Traceability.** Requirement kritis harus dapat ditelusuri ke modul, endpoint, tabel, dan test.

---

## 5. System Context

```mermaid
flowchart LR
    SATKER[Satker/OPD] --> WEB[E-Monev Web]
    PIMPINAN[Pimpinan] --> WEB
    ADMIN[Admin] --> WEB

    WEB --> API[Go REST API]
    API --> DB[(PostgreSQL)]
    API --> STORE[(Object Storage)]
    API --> JOBS[Background Jobs]

    JOBS --> DB
    JOBS --> STORE
```

### External Actor

| Actor | Interaksi Utama |
|---|---|
| Satker/OPD | Melihat target, mengisi realisasi, submit, memperbaiki revision, dan melihat laporan unit. |
| Pimpinan | Target/pagu/threshold sesuai scope, dashboard agregat, review, request revision, verify sebagai keputusan akhir, re-open, dan laporan. |
| Admin | Institution, branding, user, organization, scope, tahun/periode, master data, konfigurasi teknis, impor master data, dan audit. |

Integrasi SIPD, SIRUP, SP2D, e-SAKIP, GIS, atau SSO berada di luar baseline MVP dan harus ditambahkan melalui adapter terpisah.

---

## 6. Container Architecture

```mermaid
flowchart TB
    BROWSER[Browser]

    subgraph APP[E-Monev Deployment]
        NEXT[Next.js Web]
        GO[Go API - Modular Monolith]
        WORKER[Go Worker]
        PG[(PostgreSQL)]
        OBJECT[(MinIO/S3-compatible Storage)]
        REDIS[(Redis - Optional)]
    end

    BROWSER -->|HTTPS| NEXT
    NEXT -->|REST JSON| GO
    GO --> PG
    GO --> OBJECT
    GO --> REDIS
    WORKER --> PG
    WORKER --> OBJECT
    WORKER --> REDIS
```

### Komponen

| Komponen | Tanggung Jawab |
|---|---|
| Next.js Web | UI, routing, form, tabel, grafik, filter, accessibility, dan pemanggilan API. |
| Go API | Authentication, authorization, domain rules, workflow, transaction, calculation, import/export orchestration, dan audit. |
| Go Worker | Pekerjaan yang memerlukan waktu lebih lama seperti import besar dan pembuatan laporan. Dapat berjalan dalam binary yang sama pada MVP. |
| PostgreSQL | Sumber data transaksional utama dan audit metadata. |
| Object Storage | Logo, branding asset, file import, dan hasil export. MinIO digunakan pada local development. |
| Redis | Cache, rate limit, atau queue jika diperlukan. Tidak menjadi dependency wajib pada fase awal. |

Next.js tidak mengakses PostgreSQL secara langsung. Semua data domain melewati Go API.

---

## 7. Deployment Model

Baseline menggunakan model:

```text
1 deployment
└── 1 Institution aktif
    └── banyak Organization/Satker/OPD
        └── hierarchy Organization opsional
```

Konsekuensi:

- Database tidak digunakan sebagai shared multi-tenant SaaS lintas Institution pada MVP.
- Setiap Organization tetap mempunyai isolasi akses.
- Branding dan konfigurasi Institution berlaku untuk seluruh deployment.
- Deployment baru untuk instansi lain menggunakan konfigurasi dan database terpisah.
- Model data tetap menyimpan relasi `institution_id` pada Organization untuk integritas dan kemungkinan evolusi.

---

## 8. Frontend Architecture

### Responsibilities

Frontend bertanggung jawab terhadap:

- Rendering halaman berdasarkan role.
- Navigation dan route guard untuk pengalaman pengguna.
- Form state dan client-side validation dasar.
- Filter, sorting, pagination, dan drill-down.
- Grafik dan tabel dashboard.
- Loading, empty, error, success, dan read-only state.
- Format Rupiah, angka, tanggal, persentase, serta timezone tampilan.
- Accessibility dan responsive behavior.

Frontend tidak boleh menjadi satu-satunya tempat untuk:

- Memeriksa permission.
- Memvalidasi organization scope.
- Menentukan allowed workflow transition.
- Menghitung nilai resmi deviasi/severity.
- Menentukan data yang boleh masuk laporan resmi.

### Suggested Frontend Layers

```text
apps/frontend/
├── app/
│   ├── (auth)/
│   ├── (satker)/
│   ├── (pimpinan)/
│   ├── (admin)/
│   └── api-health/
├── src/
│   ├── features/
│   ├── components/
│   ├── design-system/
│   ├── lib/api/
│   ├── lib/auth/
│   ├── lib/format/
│   ├── hooks/
│   ├── schemas/
│   └── types/
└── public/
```

### Feature Boundaries

```text
features/
├── auth
├── dashboard
├── reporting
├── monitoring-item
├── evaluation
├── reports
├── institution
├── users
├── organizations
├── periods
├── master-data
└── audit
```

### Frontend Data Rules

- Server data tidak disalin ke global state tanpa kebutuhan nyata.
- URL menyimpan filter dashboard/list yang perlu dibagikan atau dipertahankan.
- Semua mutation menampilkan hasil server, bukan mengasumsikan berhasil.
- Form mengirim concurrency version untuk mencegah lost update.
- UI menyembunyikan action yang tidak tersedia, tetapi backend tetap memverifikasinya.
- Status dan severity menggunakan token design system, bukan warna hard-coded pada setiap halaman.

### Authentication Adapter and Role Landing

Frontend memakai satu interface identity/session dengan dua adapter:

```text
Auth UI dan Route Guard
        ↓
Auth Port
├── MockAuthAdapter  → local development dan isolated test
└── HttpAuthAdapter  → Go API dan server-managed session
```

Mock adapter meniru kontrak login/logout/current-user, tetapi bukan mekanisme keamanan.
UI tidak menampilkan role switcher. Role ditentukan oleh akun dan pergantian role hanya
melalui logout/login. Root route menyelesaikan destination berdasarkan session:

```text
/ → /login | /satker | /pimpinan | /admin
```

### Shared Application Shell

Halaman terproteksi menggunakan fondasi shell bersama untuk sidebar, top bar, mobile
drawer, organization scope, fiscal year/period, notification, account menu, dan logout.
Navigation disuntikkan berdasarkan role/capability. Dashboard adalah page content di
dalam shell dan tidak memiliki sidebar/header duplikat.

Route guard frontend menangani redirect anonymous serta tampilan Forbidden untuk
cross-role access. Go API tetap memverifikasi session, capability, organization scope,
ownership, period, dan workflow pada setiap request.

---

## 9. Backend Architecture

Backend menggunakan modular monolith dengan pemisahan domain yang tegas.

### Layering

```text
Transport / HTTP Handler
        ↓
Application Service / Use Case
        ↓
Domain Model dan Domain Policy
        ↓
Repository Interface
        ↓
PostgreSQL / Object Storage / External Adapter
```

### Layer Responsibilities

| Layer | Tanggung Jawab |
|---|---|
| Transport | Parse request, authentication context, schema validation, response mapping. |
| Application | Orkestrasi use case, authorization, transaction boundary, idempotency, audit orchestration. |
| Domain | Invariant, calculation, workflow policy, entity behavior. |
| Repository | Persistensi dan query yang tetap menghormati scope. |
| Infrastructure | Database driver, object storage, email/notification adapter, report renderer. |

Handler tidak boleh berisi query SQL langsung atau business rule kompleks.

### Backend Modules

| Module | Tanggung Jawab |
|---|---|
| `auth` | Login, logout, session, password, rate limit context. |
| `institution` | Profile, branding, terminology, global configuration. |
| `identity` | User, tiga role baseline, permission mapping, organization scope. |
| `organization` | Hierarchy, type, status, responsible officer. |
| `period` | Fiscal year, period cycle, deadline, open/close/re-open. |
| `planning` | Program, Activity, Subactivity, Indicator, Unit of Measure. |
| `target` | Annual/periodic/cumulative target dan assignment. |
| `budget` | Budget Version, Funding Source, revision history. |
| `monitoring` | Monitoring Item, Realization Revision, deviation, severity. |
| `workflow` | Submit, review, revision, verify sebagai keputusan akhir, dan re-open. |
| `evaluation` | Evaluation note, review comment, cause, follow-up. |
| `dashboard` | Read model, aggregate, completeness, major deviation. |
| `reporting` | Preview, official snapshot, PDF/Excel export. |
| `importer` | Upload, validation, preview, import result. |
| `audit` | Append-only Audit Event dan pencarian audit. |

Modul berkomunikasi melalui application service atau interface yang jelas, bukan membaca tabel milik modul lain secara acak.

---

## 10. Suggested Backend Structure

```text
apps/backend/
├── cmd/
│   ├── api/
│   ├── worker/
│   └── migrate/
├── internal/
│   ├── platform/
│   │   ├── config/
│   │   ├── database/
│   │   ├── httpserver/
│   │   ├── logging/
│   │   ├── storage/
│   │   └── transaction/
│   ├── auth/
│   ├── institution/
│   ├── identity/
│   ├── organization/
│   ├── period/
│   ├── planning/
│   ├── target/
│   ├── budget/
│   ├── monitoring/
│   ├── workflow/
│   ├── evaluation/
│   ├── dashboard/
│   ├── reporting/
│   ├── importer/
│   └── audit/
├── migrations/
└── tests/
```

Struktur internal setiap modul dapat mengikuti pola:

```text
module/
├── domain.go
├── policy.go
├── service.go
├── repository.go
├── postgres_repository.go
├── http_handler.go
├── dto.go
└── service_test.go
```

Pola tersebut merupakan pedoman, bukan kewajiban membuat file kecil untuk setiap tipe. Cohesion lebih penting daripada jumlah file.

---

## 11. Core Data Architecture

### Conceptual Model

```mermaid
erDiagram
    INSTITUTION ||--o{ ORGANIZATION : has
    ORGANIZATION ||--o{ ORGANIZATION : parent_of
    USER ||--o{ USER_ORGANIZATION_SCOPE : assigned
    ORGANIZATION ||--o{ USER_ORGANIZATION_SCOPE : scopes

    ORGANIZATION ||--o{ MONITORING_ITEM : owns
    PROGRAM ||--o{ ACTIVITY : contains
    ACTIVITY ||--o{ SUBACTIVITY : contains
    ACTIVITY ||--o{ INDICATOR : measured_by
    SUBACTIVITY ||--o{ INDICATOR : measured_by

    INDICATOR ||--o{ TARGET : has
    MONITORING_ITEM ||--o{ TARGET : references
    MONITORING_ITEM ||--o{ BUDGET_VERSION : funded_by
    MONITORING_ITEM ||--o{ REALIZATION_REVISION : reported_as
    REALIZATION_REVISION ||--o{ EVALUATION : evaluated_by
    REALIZATION_REVISION ||--o{ WORKFLOW_EVENT : transitions
    REALIZATION_REVISION ||--o{ REPORT_SNAPSHOT_ITEM : reported_in
    REPORT_SNAPSHOT ||--o{ REPORT_SNAPSHOT_ITEM : contains
```

### Main Tables

```text
institutions
institution_settings
organizations
organization_types
users
roles
permissions
role_permissions
user_organization_scopes
sessions

fiscal_years
periods
programs
activities
subactivities
indicators
units_of_measure
funding_sources

monitoring_items
targets
budget_versions
realization_revisions
evaluations
workflow_events

severity_configurations
report_snapshots
report_snapshot_items
import_jobs
import_rows
audit_events
```

### Data Type Rules

- Gunakan UUID untuk identifier publik dan internal utama.
- Gunakan `NUMERIC/DECIMAL`, bukan floating point, untuk uang, target, actual, persentase, dan hasil perhitungan resmi.
- Simpan timestamp dalam UTC; tampilkan menggunakan timezone deployment, default `Asia/Jakarta`.
- Simpan tanggal periode sebagai date, bukan timestamp, jika tidak membutuhkan jam.
- Nilai uang menyimpan currency dan precision yang konsisten; baseline menggunakan Rupiah.
- Gunakan explicit status enum/check constraint atau reference yang dikendalikan aplikasi.
- Record historis menyimpan actor, timestamp, dan version.

### Data Ownership

Setiap record scoped seperti Monitoring Item, Target, Budget Version, Realization Revision, Evaluation, dan Workflow Event harus dapat ditelusuri ke Organization.

Query scoped dilarang hanya mengandalkan ID resource. Query harus memverifikasi bahwa Organization resource termasuk scope user.

---

## 12. Monitoring Item Architecture

Monitoring Item adalah unit pelaporan, bukan sekadar master Activity.

Baseline identity:

```text
Organization
+ planning node (Activity/Subactivity)
+ Indicator
+ Fiscal Year
+ Period
= Monitoring Item
```

Monitoring Item menghubungkan:

- Target.
- Budget Version.
- Dimension aktif.
- Periodic dan cumulative value.
- Realization Revision.
- Evaluation.
- Workflow status.
- Audit dan report snapshot.

Monitoring Item dibentuk dari master data Admin dan baseline target/pagu Pimpinan;
item tidak dibuat bebas oleh Satker ketika mengisi pelaporan.

Unique constraint harus mencegah dua Monitoring Item aktif untuk kombinasi identitas yang sama, kecuali model deployment mendefinisikan discriminator tambahan secara eksplisit.

---

## 13. Access Architecture

### Baseline Roles

| Role Key | Hak Utama |
|---|---|
| `SATKER` | Target read, realization draft/update, submit/resubmit, dashboard dan report scope sendiri. |
| `PIMPINAN` | Target/pagu/threshold scoped, dashboard agregat, review, revision request, verify sebagai keputusan akhir, re-open, dan official report. |
| `ADMIN` | Konfigurasi teknis, user/scope, organization, period, master data, import master data, dan audit. |

Aktivitas review, keputusan verifikasi akhir, dan executive viewing merupakan kapabilitas role `PIMPINAN`.

### Authorization Decision

Setiap mutation memeriksa:

```text
Authenticated User
+ Active Account
+ Role Capability
+ Organization Scope
+ Resource Ownership
+ Period State
+ Workflow State
= Allow / Deny
```

### Organization Scope

- Satker biasanya memiliki satu atau beberapa Organization terbatas.
- Pimpinan dapat memiliki beberapa Organization atau seluruh hierarchy sesuai penugasan.
- Admin mengelola scope, tetapi akses data domain tetap mengikuti kebijakan endpoint.
- Scope seluruh hierarchy harus direpresentasikan eksplisit atau diekspansi secara aman oleh backend.
- Scope kosong berarti tidak memiliki akses scoped, bukan seluruh Organization.

### Authorization Enforcement

- Middleware membangun authentication context.
- Application service melakukan authorization terhadap action dan resource.
- Repository menerima daftar Organization yang telah diotorisasi atau query specification yang scoped.
- Test wajib mencoba akses ID Organization lain secara langsung.

---

## 14. Authentication and Session

Baseline menggunakan server-managed session:

```text
Login
→ credential verification
→ session record dibuat
→ secure HttpOnly cookie diberikan
→ request berikutnya membawa session cookie
```

Rules:

- Password di-hash menggunakan password hashing algorithm yang sesuai dan dikonfigurasi terpusat.
- Session ID tidak disimpan pada local storage.
- Cookie menggunakan `HttpOnly`, `Secure` pada HTTPS, dan `SameSite` yang sesuai.
- Session mempunyai idle expiration dan absolute expiration.
- Logout mencabut session di server.
- Password reset mencabut session lama sesuai kebijakan.
- Login diberi rate limit.
- Error login tidak mengungkap apakah username terdaftar.

Redis dapat digunakan sebagai session store jika deployment memerlukan banyak instance. PostgreSQL-backed session cukup untuk baseline awal.

---

## 15. Workflow Architecture

Workflow diimplementasikan sebagai state machine eksplisit pada domain service.

```text
Draft
→ Submitted
→ In Review
├→ Revision Requested → Resubmitted → In Review
└→ Verified
```

### Allowed Transitions

| From | Action | To | Actor |
|---|---|---|---|
| Draft | Submit | Submitted | Satker |
| Submitted | Start Review | In Review | Pimpinan |
| In Review | Request Revision | Revision Requested | Pimpinan |
| Revision Requested | Resubmit | Resubmitted | Satker |
| Resubmitted | Start Review | In Review | Pimpinan |
| In Review | Verify | Verified | Pimpinan |
| Verified | Re-open | Revision Requested | Pimpinan/Admin |

### Transition Requirements

- Generic endpoint seperti `PATCH status` dilarang.
- Gunakan action endpoint atau command khusus untuk setiap transition.
- Setiap transition berjalan dalam database transaction.
- Setiap transition menghasilkan Workflow Event dan Audit Event.
- `Request Revision` dan `Re-open` membutuhkan reason.
- `Verify` hanya menerima status `In Review` dan menjadi keputusan akhir workflow normal.
- `Verified` membuat submission resmi dan read-only.
- Re-open membuat Realization Revision baru dan tidak mengubah revision Verified lama.
- Penutupan administratif dilakukan melalui Period `CLOSED`, bukan status submission tambahan.

---

## 16. Calculation Architecture

Semua perhitungan resmi dilakukan di Go menggunakan decimal-safe calculation.

### Deviation

```text
Deviation = Actual - Target
```

### Deviation Percentage

```text
Jika Target != 0:
Deviation % = ((Actual - Target) / ABS(Target)) × 100%

Jika Target = 0:
Deviation % = N/A
```

### Performance Direction

- `HIGHER_IS_BETTER`
- `LOWER_IS_BETTER`
- `TARGET_RANGE`

Deviation dasar tidak berubah. Performance Direction digunakan untuk menghitung Performance Gap dan Severity.

### Severity

Default baseline:

| Severity | Performance Gap |
|---|---:|
| `ON_TRACK` | `>= 0%` |
| `WARNING` | `>= -10%` dan `< 0%` |
| `CRITICAL` | `< -10%` |

Precedence konfigurasi:

```text
Indicator override
→ Dimension override
→ Deployment default
```

### Periodic and Cumulative Values

- Target tahunan dibedakan dari target Period. Target Period dan Actual menyimpan tipe nilai Periodic/Cumulative secara eksplisit.
- API tidak mencampur nilai periodik dan kumulatif dalam satu aggregate.
- Nilai kumulatif harus dapat direkonsiliasi dengan nilai periodik atau formula agregasinya.
- UI wajib menampilkan label `Periodik` atau `Kumulatif`.

### Aggregation

- Budget dan financial realization menggunakan `SUM`.
- Indicator menggunakan `SUM`, `WEIGHTED_AVERAGE`, `LAST_VALUE`, atau `NONE`.
- `WEIGHTED_AVERAGE` membutuhkan weight yang valid.
- `NONE` menolak aggregate lintas item.
- Aggregate dashboard tidak boleh menghitung rata-rata indikator tanpa aturan eksplisit.

---

## 17. Versioning and Immutability

### Budget Version

Perubahan pagu selalu membuat record baru:

```text
Budget V1
→ Budget V2 references V1
→ Budget V3 references V2
```

Setiap versi menyimpan:

- Nilai pagu.
- Funding Source.
- Waktu berlaku.
- Actor.
- Reason.
- Previous version.

### Realization Revision

- Draft awal adalah revision pertama.
- Re-open Verified membuat revision baru.
- Revision resmi sebelumnya tetap read-only.
- Submission menunjuk revision yang sedang diproses.
- Report snapshot menunjuk revision yang resmi saat report dibuat.

### Optimistic Concurrency

Record mutable menggunakan version number atau updated timestamp sebagai concurrency token.

Jika client mengubah versi lama, API mengembalikan conflict dan meminta client memuat data terbaru.

---

## 18. Audit Architecture

Audit Event bersifat append-only.

### Minimum Event

- Login/logout.
- Create/update/deactivate.
- Role dan scope change.
- Import/export.
- Target dan budget revision.
- Submit/revision/verify/re-open dan Period open/close/re-open.
- Period open/close/re-open.
- Institution dan configuration change.

### Audit Event Shape

```text
id
occurred_at
actor_type
actor_id
action
entity_type
entity_id
institution_id
organization_id
previous_value
new_value
reason
request_id
ip_address [controlled]
user_agent [controlled]
```

Rules:

- Application role tidak memiliki update/delete operation untuk Audit Event.
- Previous/new value harus menyaring password, session, token, dan secret.
- Audit write berada dalam transaction yang sama dengan perubahan domain jika memungkinkan.
- Kegagalan menulis audit untuk action wajib menyebabkan transaction dibatalkan.
- Default retention tanpa batas selama deployment aktif.
- Archival tidak boleh mengubah histori atau urutan kejadian.

Database privilege production sebaiknya memisahkan akses append audit dari akses administratif database.

---

## 19. Reporting Architecture

### Operational Preview

Preview dapat menampilkan data non-resmi jika status ditampilkan secara jelas.

### Official Report

Official Report hanya menggunakan Realization Revision berstatus `Verified`.

Proses:

```text
User memilih filter
→ API memvalidasi role dan scope
→ API memilih revision resmi
→ Report Snapshot dibuat
→ Worker menghasilkan PDF/Excel
→ File disimpan di Object Storage
→ Audit Event dibuat
→ User mengunduh file
```

Report Snapshot minimal menyimpan:

- Institution identity dan branding reference.
- Filter.
- Fiscal Year dan Period.
- Organization scope.
- Realization Revision ID.
- Budget Version ID.
- Status data.
- Generated by/at.
- Template version.
- File checksum dan storage key.

Re-open setelah report dibuat tidak mengubah report lama. Report baru menghasilkan snapshot baru.

PDF dihasilkan dari report template terkontrol. Excel dihasilkan dari dataset yang sama agar angka PDF dan Excel konsisten.

---

## 20. Import Architecture

Import master data mengikuti lifecycle:

```text
Upload
→ Virus/type/size validation
→ Parse
→ Row validation
→ Preview
→ Confirm
→ Transactional import
→ Result summary
```

Rules:

- File upload belum langsung mengubah master data.
- Setiap row menyimpan status valid/error dan pesan koreksi.
- Confirmation menggunakan import job/version yang sama dengan preview.
- Import harus idempotent berdasarkan job dan unique business key.
- Relasi parent divalidasi sebelum commit.
- Import besar dijalankan sebagai background job.
- Hasil import dan perubahan data diaudit.

---

## 21. API Architecture

### Style

- REST JSON over HTTPS.
- Base path versioned, misalnya `/api/v1`.
- OpenAPI menjadi kontrak machine-readable.
- Resource endpoint untuk CRUD; action endpoint untuk workflow.

Contoh:

```text
POST /api/v1/auth/login
POST /api/v1/auth/logout

GET  /api/v1/monitoring-items
GET  /api/v1/monitoring-items/{id}
PUT  /api/v1/monitoring-items/{id}/realization-draft

POST /api/v1/submissions/{id}/submit
POST /api/v1/submissions/{id}/start-review
POST /api/v1/submissions/{id}/request-revision
POST /api/v1/submissions/{id}/resubmit
POST /api/v1/submissions/{id}/verify
POST /api/v1/submissions/{id}/reopen
```

### API Requirements

- Pagination untuk list.
- Filter dan sorting di-whitelist.
- Request ID pada setiap response.
- Idempotency key untuk action yang berisiko terduplikasi.
- Concurrency token untuk update mutable.
- Error memakai machine-readable code dan human-readable message.
- Date/time menggunakan ISO 8601.
- Decimal dikirim sebagai string jika diperlukan untuk menjaga precision.
- Organization ID dari client tidak dipercaya tanpa validasi scope.

### Error Shape

```json
{
  "error": {
    "code": "SUBMISSION_ALREADY_VERIFIED",
    "message": "Submission Verified bersifat read-only. Lakukan re-open sebelum membuat koreksi.",
    "requestId": "...",
    "fields": []
  }
}
```

Validation error harus menyebut Field, Problem, dan Expected Correction.

---

## 22. Dashboard Read Architecture

Dashboard menggunakan query/read service terpisah dari mutation service, tetapi tetap berada dalam monolith dan database yang sama.

Strategi awal:

- Query PostgreSQL dengan index yang sesuai.
- Aggregate berdasarkan Year, Period, Organization, dimension, status, dan value type.
- Tidak membuat materialized view sebelum kebutuhan performa terbukti.
- Tambahkan materialized view atau summary table jika volume dan profiling membutuhkannya.
- Cache hanya digunakan untuk response yang aman terhadap role/scope dan mempunyai invalidation yang jelas.

Kelengkapan laporan dipisahkan menjadi:

- Kelengkapan pengisian.
- Kelengkapan submission.
- Kelengkapan resmi.

Denominator berasal dari Monitoring Item aktif dan wajib dilaporkan pada filter context yang sama.

---

## 23. Security Architecture

### Baseline Controls

- HTTPS/TLS pada production.
- Password hashing.
- Secure server-managed session.
- CSRF protection untuk cookie-authenticated mutation.
- CORS allowlist.
- Server-side authorization.
- Organization isolation.
- Input validation dan parameterized query.
- Output encoding dan Content Security Policy.
- Login/API rate limiting.
- File type, size, dan content validation.
- Secret melalui environment/secret store, bukan repository.
- Dependency scanning dan patching rutin.
- Audit logging tanpa secret.

### Sensitive Data

Data berikut dilarang masuk log atau audit payload:

- Password.
- Session ID.
- Reset token.
- Authorization secret.
- Database credential.
- Object storage secret.

### Administrative Operations

Re-open, role/scope change, budget revision, period close, dan official export wajib mempunyai authorization eksplisit dan Audit Event.

---

## 24. Reliability and Operations

### Health Endpoints

```text
/health/live  → process hidup
/health/ready → dependency utama siap
```

### Logging

- Structured JSON log pada production.
- Request ID/correlation ID.
- User ID dan Organization ID hanya jika aman dan relevan.
- Tidak mencatat seluruh payload secara default.
- Error domain dibedakan dari infrastructure failure.

### Metrics

Minimum operational metrics:

- Request count, latency, dan error rate.
- Database connection usage.
- Login failure/rate limit.
- Import/export job duration dan failure.
- Workflow action count dan failure.
- Object storage failure.

### Backup and Restore

- Automated PostgreSQL backup.
- Object storage backup atau replication sesuai deployment.
- Backup dienkripsi dan mempunyai retention.
- Restore procedure harus diuji berkala.
- Database dan object storage perlu checkpoint yang konsisten untuk report artifact penting.

### Graceful Shutdown

API menghentikan penerimaan request baru, menyelesaikan request aktif dalam batas waktu, lalu menutup koneksi database dan worker secara aman.

---

## 25. Local Development Architecture

Local development menggunakan Docker Compose.

```text
docker compose
├── web       (Next.js)
├── api       (Go)
├── worker    (Go, optional separate process)
├── postgres
├── minio
└── redis     (optional profile)
```

### Development Requirements

- Satu command untuk menjalankan dependency lokal.
- Migration dijalankan eksplisit dan dapat diulang secara aman.
- Seed menyediakan Institution, Organization, tiga role, user demo, tahun, periode, dan contoh Monitoring Item.
- Credential demo hanya digunakan pada local/test.
- Environment example tidak berisi secret nyata.
- Frontend dan backend mendukung hot reload.
- Test dapat dijalankan tanpa dependency cloud.

### Suggested Local URLs

```text
Web          : http://localhost:3000
API          : http://localhost:8080
PostgreSQL   : localhost:5432
MinIO API    : http://localhost:9000
MinIO Console: http://localhost:9001
```

Port dapat diubah melalui environment configuration dan tidak menjadi bagian business rule.

---

## 26. Repository Structure

```text
/
├── AGENTS.md
├── README.md
├── compose.yaml
├── .env.example
├── apps/
│   ├── frontend/
│   └── backend/
├── api/
│   └── openapi.yaml
├── docs/
│   ├── PRD.md
│   ├── GLOSSARY.md
│   ├── ARCHITECTURE.md
│   ├── API_GUIDELINES.md
│   ├── BUSINESS_RULES.md
│   ├── WORKFLOW.md
│   ├── RBAC.md
│   ├── DATABASE_DESIGN.md
│   ├── UI_UX_SPEC.md
│   ├── TEST_STRATEGY.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── decisions/
├── scripts/
└── deployments/
```

Jika frontend dan backend kemudian dipisah menjadi repository berbeda, kontrak OpenAPI dan versioning release harus tetap menjadi penghubung resmi.

---

## 27. Testing Architecture

### Unit Test

- Deviation dan percentage.
- Performance direction dan severity.
- Periodic/cumulative validation.
- Aggregation method.
- Workflow transition policy.
- Budget version creation.
- Completeness formula.

### Integration Test

- Repository dengan PostgreSQL nyata/test container.
- Database constraints dan migration.
- Transaction rollback.
- Audit Event dibuat bersama perubahan domain.
- Official Report hanya memilih Verified.

### Authorization Test

- Satker tidak dapat mengakses Organization lain.
- Pimpinan hanya dapat bertindak pada scope-nya.
- Admin tidak dapat melewati workflow verifikasi melalui generic update.
- Request dengan resource ID valid tetapi scope salah harus ditolak.

### End-to-End Test

```text
Admin setup institution, organization, period, dan master data
→ Pimpinan menetapkan target, pagu, dan threshold
→ Satker draft dan submit
→ Pimpinan request revision
→ Satker resubmit
→ Pimpinan verify sebagai keputusan akhir
→ Official report dibuat
→ Period ditutup dan seluruh mutation periode ditolak
```

Bug pada authorization, workflow, audit, atau data resmi dianggap berisiko tinggi dan memerlukan regression test.

---

## 28. Performance and Scalability

Baseline tidak menggunakan microservices. Scaling dilakukan bertahap:

1. Index dan optimasi query.
2. Pagination dan bounded filter.
3. Background job untuk import/export.
4. Cache terkontrol untuk reference/read-heavy data.
5. Summary table atau materialized view untuk dashboard.
6. Horizontal API instance dengan shared session store jika diperlukan.
7. Pemisahan service hanya setelah bottleneck dan ownership terbukti.

Index minimum perlu mempertimbangkan:

- Organization.
- Fiscal Year dan Period.
- Workflow status.
- Indicator.
- Monitoring Item identity.
- Submitted/verified timestamp.
- Audit actor/action/entity/timestamp.

Target performa numerik ditentukan dalam NFR setelah volume data deployment diketahui.

---

## 29. Architecture Decisions

| ID | Decision | Status |
|---|---|---|
| AR-01 | Next.js + TypeScript digunakan untuk frontend. | Accepted |
| AR-02 | Go REST API menjadi sumber kebenaran business rule. | Accepted |
| AR-03 | PostgreSQL menjadi primary transactional database. | Accepted |
| AR-04 | Backend menggunakan modular monolith. | Accepted |
| AR-05 | Satu Institution per deployment. | Accepted |
| AR-06 | Tiga role baseline: Satker, Pimpinan, Admin. | Accepted |
| AR-07 | Server-managed session digunakan untuk baseline authentication. | Accepted |
| AR-08 | Organization authorization ditegakkan di backend. | Accepted |
| AR-09 | Workflow menggunakan explicit state machine dan action command. | Accepted |
| AR-10 | Budget, Realization, Audit, dan Official Report menjaga histori immutable. | Accepted |
| AR-11 | Object storage menggunakan S3-compatible interface. | Accepted |
| AR-12 | Redis bersifat opsional sampai terdapat kebutuhan cache/queue/multi-instance. | Accepted |
| AR-13 | REST contract didokumentasikan melalui OpenAPI. | Accepted |

Keputusan yang mempunyai konsekuensi besar dan alternatif signifikan harus dibuat sebagai ADR di `docs/decisions/`.

---

## 30. Out of Scope Architecture

Baseline MVP belum mendesain secara penuh:

- Shared multi-tenant SaaS lintas Institution.
- Microservices.
- Public/guest dashboard.
- SIPD/SIRUP/SP2D/e-SAKIP integration.
- GIS.
- Contract/procurement management.
- Corrective action workflow.
- SSO/MFA.
- Native mobile dan offline synchronization.
- Regulatory report designer.
- Data warehouse atau advanced analytics platform.

Extension tersebut harus menggunakan boundary dan adapter yang jelas agar tidak mencemari domain baseline.

---

## 31. Rules for Coding Agents

Sebelum mengimplementasikan fitur, agent wajib:

1. Membaca PRD, Glossary, Architecture, dan dokumen domain terkait.
2. Memastikan role hanya `SATKER`, `PIMPINAN`, dan `ADMIN` pada baseline.
3. Menempatkan business rule dan authorization pada Go backend.
4. Tidak membuat endpoint generic untuk mengubah workflow status.
5. Tidak menghapus atau menimpa Budget Version, Realization Revision, Audit Event, dan Report Snapshot lama.
6. Menambahkan organization scope pada query domain yang relevan.
7. Menggunakan decimal-safe type untuk angka resmi.
8. Menambahkan migration untuk perubahan schema.
9. Menambahkan test untuk workflow, authorization, calculation, dan audit.
10. Memperbarui OpenAPI dan dokumentasi jika kontrak berubah.

Fitur belum dianggap selesai jika hanya bekerja melalui UI tetapi dapat dilewati melalui API langsung.

---

## 32. Open Technical Decisions

Hal berikut ditetapkan sebelum implementasi modul terkait dan dicatat melalui ADR atau dokumen teknis:

- Versi runtime dan dependency yang dipin.
- Library query/database Go.
- Library schema validation frontend/backend.
- Renderer PDF dan strategi font.
- Library Excel.
- Detail session expiration dan password policy.
- Batas ukuran serta format file import/branding.
- Strategi background job awal: database-backed atau Redis-backed.
- Target performa berdasarkan estimasi jumlah Organization, Monitoring Item, dan user.
- Backup retention sesuai regulasi deployment.

Open technical decision tidak boleh digunakan untuk menunda implementasi domain yang tidak bergantung padanya.
