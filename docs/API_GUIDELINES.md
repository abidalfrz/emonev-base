# API GUIDELINES — BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**API Style:** REST JSON over HTTPS  
**Contract:** OpenAPI 3.1  
**Base Path:** `/api/v1`  
**Version:** 1.1  
**Last Updated:** 30 Agustus 2026  
**Status:** Baseline API Guidelines  

---

## 1. Tujuan

Dokumen ini menetapkan aturan desain dan implementasi API antara frontend Next.js dan backend Go. Kontrak machine-readable berada di `/api/openapi.yaml`.

Tujuan utama:

- Menjaga frontend dan backend memakai kontrak yang sama.
- Mencegah business rule hanya diterapkan di UI.
- Menstandarkan authentication, authorization, pagination, error, decimal, waktu, dan file.
- Menjamin workflow hanya berubah melalui action yang sah.
- Menjaga Organization Scope pada seluruh resource terkait.
- Memungkinkan code generation, contract testing, dan dokumentasi API.

Jika dokumen ini berbeda dari PRD atau Baseline Design Decisions, PRD menjadi sumber kebenaran business rule dan API contract harus diperbarui.

---

## 2. Prinsip API

1. **Backend authoritative.** Go API menentukan authorization, workflow, perhitungan, audit, dan data resmi.
2. **Contract-first.** Perubahan endpoint atau schema dimulai dari OpenAPI.
3. **Resource-oriented.** CRUD memakai resource endpoint; workflow memakai action endpoint eksplisit.
4. **Scoped by default.** Resource organisasi selalu diperiksa terhadap Organization Scope user.
5. **No silent overwrite.** Mutation memakai concurrency token untuk data mutable.
6. **History preserved.** Revisi pagu, realisasi, dan laporan resmi tidak di-overwrite.
7. **Precise numbers.** Decimal dan uang tidak memakai floating point pada contract.
8. **Predictable errors.** Error mempunyai code stabil dan pesan yang dapat ditampilkan.
9. **Idempotent critical actions.** Action berisiko duplikat menerima idempotency key.
10. **Auditable mutations.** Mutation penting menghasilkan Audit Event.

---

## 3. URL dan Versioning

### Base URL

```text
/api/v1
```

Contoh:

```text
GET  /api/v1/monitoring-items
GET  /api/v1/submissions
POST /api/v1/submissions/{submissionId}/verify
```

### Naming

- Gunakan plural noun: `/users`, `/organizations`, `/periods`.
- Gunakan kebab-case untuk path: `/funding-sources`.
- Gunakan camelCase untuk JSON field: `organizationId`.
- Gunakan uppercase snake case untuk enum: `IN_REVIEW`.
- Jangan menaruh verb pada endpoint CRUD.
- Action domain eksplisit diperbolehkan: `/submit`, `/verify`, `/reopen`.

### Versioning Policy

- Breaking change memerlukan versi major path baru, misalnya `/api/v2`.
- Penambahan optional field bukan breaking change.
- Mengubah optional menjadi required merupakan breaking change.
- Menghapus enum value atau endpoint merupakan breaking change.
- Field deprecated diberi metadata `deprecated` pada OpenAPI sebelum dihapus.

---

## 4. Authentication dan Session

Baseline menggunakan server-managed session melalui secure cookie.

```text
POST /auth/login
→ server memvalidasi credential
→ session dibuat
→ HttpOnly cookie dikirim
```

Ketentuan:

- Session ID tidak disimpan di local storage.
- Cookie production memakai `HttpOnly`, `Secure`, dan `SameSite` yang sesuai.
- Mutation berbasis cookie dilindungi CSRF token.
- Session mempunyai idle dan absolute expiration.
- Logout mencabut session server-side.
- Password reset dapat mencabut session aktif sesuai kebijakan.
- Error login tidak mengungkap apakah username terdaftar.
- Endpoint selain public endpoint memerlukan session aktif.

Public endpoint baseline:

- `POST /auth/login`
- `POST /auth/forgot-password`
- `POST /auth/reset-password`
- `GET /institution/public-config`
- Health endpoint di luar business API.

---

## 5. Role dan Authorization

Baseline hanya mempunyai tiga role:

- `SATKER`
- `PIMPINAN`
- `ADMIN`

Permission adalah kapabilitas internal role, bukan role tambahan.

Setiap request scoped diperiksa menggunakan:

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

### Security Rules

- Frontend route guard bukan pengganti backend authorization.
- Organization ID dari request tidak dipercaya sebelum divalidasi.
- Resource di luar scope dapat dikembalikan sebagai `404` untuk mengurangi information disclosure.
- Scope kosong berarti tidak mempunyai akses scoped.
- Admin tidak dapat mengubah status workflow melalui generic update.
- Pimpinan hanya dapat review/verify/reopen pada scope kewenangannya.
- Pimpinan mengelola target, pagu, dan severity threshold hanya dalam Organization Scope.
- Admin tidak mempunyai endpoint mutation untuk target, pagu, atau severity threshold.
- Satker hanya dapat mengubah Draft atau Revision Requested pada scope kewenangannya.
- Pada identity mutation, scope OPD wajib dan dapat dipilih hanya untuk role `SATKER`.
  Role `PIMPINAN` dan `ADMIN` selalu dinormalisasi backend ke root Institution dengan
  cakupan seluruh turunannya.

---

## 6. Request dan Response

### Content Type

```http
Content-Type: application/json
Accept: application/json
```

Upload menggunakan `multipart/form-data`.

### Single Resource Response

```json
{
  "data": {
    "id": "018f..."
  },
  "meta": {
    "requestId": "018f..."
  }
}
```

### Collection Response

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 100,
    "totalPages": 5,
    "requestId": "018f..."
  }
}
```

### Delete Behavior

Master dan domain record yang sudah digunakan tidak dihapus secara fisik melalui API. Gunakan action activate/deactivate jika tersedia.

Audit Event tidak mempunyai endpoint create, update, atau delete untuk client.

---

## 7. Identifier

- Identifier menggunakan UUID dan diperlakukan sebagai opaque string oleh client.
- Client tidak menebak arti atau urutan ID.
- Business code seperti kode Program bukan primary identifier API.
- Endpoint menerima resource ID pada path dan memvalidasi scope-nya.

Contoh:

```text
/organizations/{organizationId}
/monitoring-items/{monitoringItemId}
```

---

## 8. Decimal, Uang, dan Persentase

Nilai decimal dikirim sebagai string untuk menjaga presisi lintas JavaScript, Go, dan PostgreSQL.

```json
{
  "target": "25.00",
  "actual": "20.00",
  "deviation": "-5.00",
  "deviationPercentage": "-20.00",
  "budgetAmount": "20000000000.00"
}
```

Rules:

- Backend menolak format scientific notation jika tidak didukung schema.
- Currency baseline adalah `IDR`.
- UI melakukan format Rupiah; API mengirim nilai numerik presisi dan currency.
- Client tidak mengirim hasil resmi Deviation atau Severity.
- Backend menghitung dan mengembalikan nilai resmi.
- `null` digunakan untuk Deviation Percentage ketika Target sama dengan nol.

---

## 9. Date, Time, dan Timezone

- Timestamp memakai RFC 3339/ISO 8601 dan disimpan dalam UTC.
- Tanggal tanpa waktu memakai format `YYYY-MM-DD`.
- Timezone display berasal dari konfigurasi deployment, default `Asia/Jakarta`.
- Deadline harus menyertakan timezone atau dikonversi menjadi UTC.

Contoh:

```json
{
  "periodStart": "2026-01-01",
  "submissionDeadline": "2026-04-10T16:59:59Z",
  "updatedAt": "2026-04-08T03:15:00Z"
}
```

---

## 10. Pagination, Filter, dan Sorting

### Pagination

```text
page=1
pageSize=20
```

Rules:

- `page` dimulai dari 1.
- Default `pageSize` adalah 20.
- Maximum `pageSize` adalah 100 kecuali endpoint khusus.
- Response selalu mengembalikan total item dan total halaman untuk list UI.

### Filter

Filter menggunakan query parameter yang eksplisit:

```text
fiscalYearId
periodId
organizationId
programId
activityId
status
severity
dimension
valueType
search
```

### Sorting

```text
sort=updatedAt
order=desc
```

Field sorting harus di-whitelist oleh endpoint. Nama kolom database tidak boleh diteruskan mentah dari client.

---

## 11. Validation

Validasi dilakukan pada dua tingkat:

### Schema Validation

- Required field.
- String length.
- Enum.
- Format UUID/date/date-time/email.
- Numeric decimal format.

### Domain Validation

- Organization scope.
- Period state.
- Workflow state.
- Target tersedia.
- Indicator/dimension aktif.
- Parent reference valid.
- Duplicate prevention.
- Budget revision tidak menimpa versi lama.

Validation error harus menjelaskan:

```text
Field + Problem + Expected Correction
```

---

## 12. Error Contract

Semua error menggunakan bentuk yang konsisten:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Terdapat data yang perlu diperbaiki.",
    "requestId": "018f...",
    "fields": [
      {
        "field": "cause",
        "problem": "Penyebab deviasi wajib diisi.",
        "expectedCorrection": "Isi penyebab deviasi sebelum submit."
      }
    ],
    "details": {}
  }
}
```

### Standard Error Codes

| Code | Arti |
|---|---|
| `AUTHENTICATION_REQUIRED` | Session tidak ada atau berakhir. |
| `INVALID_CREDENTIALS` | Login gagal. |
| `ACCOUNT_INACTIVE` | Akun tidak aktif. |
| `AUTHORIZATION_DENIED` | Role tidak memiliki kapabilitas. |
| `ORGANIZATION_SCOPE_DENIED` | Resource di luar scope. |
| `RESOURCE_NOT_FOUND` | Resource tidak ditemukan dalam scope. |
| `VALIDATION_FAILED` | Schema/domain validation gagal. |
| `DUPLICATE_RESOURCE` | Business key sudah digunakan. |
| `CONCURRENCY_CONFLICT` | Client mengubah versi lama. |
| `PERIOD_NOT_OPEN` | Mutation membutuhkan Period Open. |
| `WORKFLOW_TRANSITION_NOT_ALLOWED` | State transition tidak sah. |
| `SUBMISSION_ALREADY_VERIFIED` | Submission final harus di-reopen sebelum koreksi. |
| `IDEMPOTENCY_CONFLICT` | Key digunakan dengan payload berbeda. |
| `RATE_LIMITED` | Terlalu banyak request. |
| `INTERNAL_ERROR` | Kegagalan internal yang tidak diekspos detailnya. |

### HTTP Status

| HTTP | Penggunaan |
|---:|---|
| `200` | Read, update, atau action berhasil. |
| `201` | Resource dibuat. |
| `202` | Background job diterima. |
| `204` | Berhasil tanpa body. |
| `400` | Request malformed. |
| `401` | Tidak terautentikasi. |
| `403` | Tidak mempunyai authorization. |
| `404` | Resource tidak ditemukan dalam scope. |
| `409` | Duplicate, concurrency, idempotency, atau workflow conflict. |
| `422` | Business validation gagal. |
| `429` | Rate limit. |
| `500` | Internal error. |

---

## 13. Workflow Contract

Workflow hanya berubah melalui action endpoint.

```text
Draft
→ Submitted
→ In Review
├→ Revision Requested → Resubmitted → In Review
└→ Verified
```

Allowed action:

| Endpoint Action | From | To | Role |
|---|---|---|---|
| `submit` | Draft | Submitted | Satker |
| `start-review` | Submitted | In Review | Pimpinan |
| `start-review` | Resubmitted | In Review | Pimpinan |
| `request-revision` | In Review | Revision Requested | Pimpinan |
| `resubmit` | Revision Requested | Resubmitted | Satker |
| `verify` | In Review | Verified | Pimpinan |
| `reopen` | Verified | Revision Requested | Pimpinan/Admin berizin |

Dilarang menyediakan:

```http
PATCH /submissions/{id}
{"status": "VERIFIED"}
```

Rules:

- `Verify` adalah keputusan akhir dan membuat data resmi/read-only.
- `Request Revision` dan `Re-open` membutuhkan reason.
- Re-open membuat Realization Revision baru.
- Jika Period `CLOSED`, periode harus di-reopen sebelum submission dapat di-reopen.
- Setiap action menghasilkan Workflow Event dan Audit Event dalam transaction yang sama.

---

## 14. Period Contract

Period State baseline:

- `OPEN`
- `CLOSED`

Action:

```text
open
close
reopen
```

Period `CLOSED` menolak seluruh mutation pelaporan. Membuka kembali Period tidak otomatis membuka Submission Verified.

`close` dan `reopen` menggunakan action endpoint dan wajib diaudit. `reopen` membutuhkan reason.

---

## 15. Concurrency Control

Resource mutable mempunyai field integer `version`.

Request update:

```json
{
  "version": 3,
  "notes": "Data terbaru"
}
```

Jika versi server sudah 4, response:

```http
409 Conflict
```

```json
{
  "error": {
    "code": "CONCURRENCY_CONFLICT",
    "message": "Data telah berubah. Muat ulang sebelum menyimpan kembali."
  }
}
```

API tidak otomatis menimpa perubahan user lain.

---

## 16. Idempotency

Action penting menerima header:

```http
Idempotency-Key: <UUID>
```

Minimum untuk:

- Submit/resubmit.
- Verify/reopen.
- Budget revision.
- Confirm import.
- Official report generation.

Key yang sama dengan payload sama mengembalikan hasil sebelumnya. Key sama dengan payload berbeda menghasilkan `IDEMPOTENCY_CONFLICT`.

---

## 17. Target, Actual, dan Calculation

Enum baseline:

```text
TargetHorizon:
ANNUAL
PERIOD

Dimension:
PERFORMANCE
PHYSICAL
FINANCIAL

ValueType:
PERIODIC
CUMULATIVE
```

Target `ANNUAL` tidak mempunyai `periodId/valueType`. Target `PERIOD` wajib mempunyai `periodId` dan `valueType` Periodic/Cumulative. Actual selalu terkait Period dan Value Type.

Endpoint mutation Target berada pada `/pimpinan/targets` dan wajib memvalidasi
Organization Scope, optimistic version, reason, serta Audit Event. Admin tidak
memiliki endpoint pengubah Target.

Formula backend:

```text
Deviation = Actual - Target
```

```text
Jika Target != 0:
Deviation % = ((Actual - Target) / ABS(Target)) × 100%

Jika Target = 0:
Deviation % = null
```

Client mengirim Actual dan catatan; backend mengembalikan calculation result.

---

## 18. Budget Versioning

Pagu tidak diubah melalui endpoint amount update. Gunakan revision endpoint:

```http
POST /pimpinan/budgets/{budgetId}/revisions
```

Setiap revision menyimpan:

- Amount.
- Funding Source.
- Effective date.
- Reason.
- Previous version.
- Actor dan timestamp.

Official Report menyimpan Budget Version yang digunakan.

Severity Threshold dikelola melalui `/pimpinan/severity-thresholds`. Update wajib
membawa optimistic version, tanggal mulai berlaku, dan alasan; Calculation Snapshot
serta Report Snapshot lama tidak dihitung ulang.

---

## 19. Import

Import memakai dua fase:

```text
Upload dan validate
→ Preview
→ Confirm
→ Commit
```

Rules:

- Upload tidak langsung mengubah master data.
- Preview mempunyai version/checksum.
- Confirm harus menggunakan preview yang sama.
- Row error menyebut row, field, problem, dan correction.
- Import Admin baseline hanya menerima Organization dan master/reference data;
  Target serta pagu tidak dapat diimpor melalui namespace Admin.
- Import besar dapat menghasilkan `202 Accepted`.
- Hasil import diaudit.

---

## 20. Reporting

Preview operasional dapat menggunakan status non-resmi jika status ditampilkan jelas.

Official Report:

- Hanya memilih Submission `VERIFIED`.
- Menghasilkan immutable Report Snapshot.
- Menyimpan Realization Revision dan Budget Version.
- Dibuat sebagai background job jika diperlukan.
- Menghasilkan Audit Event.
- Re-open tidak mengubah report lama.

Report job status:

- `QUEUED`
- `PROCESSING`
- `COMPLETED`
- `FAILED`

Status job bukan Workflow Status.

---

## 21. File Upload dan Download

- Upload menggunakan multipart form.
- Server memvalidasi extension, MIME type, size, dan content.
- Nama file client tidak digunakan langsung sebagai storage key.
- Object storage key tidak diekspos sebagai path filesystem.
- Download memeriksa session, role, scope, dan ownership.
- Link download sementara harus mempunyai expiration pendek.
- Logo dan import file mempunyai limit serta allowlist terpisah.

---

## 22. Audit

Client tidak membuat Audit Event secara langsung. Application service membuatnya sebagai konsekuensi mutation.

Audit Event tidak mempunyai endpoint mutation publik.

Payload audit wajib menyaring:

- Password.
- Session ID.
- Reset token.
- CSRF token.
- Secret dan credential.

Mutation berikut minimal diaudit:

- User/role/scope.
- Institution/branding.
- Organization dan master data.
- Period open/close/reopen.
- Target dan Budget Version.
- Submit/revision/verify/reopen.
- Import dan official export.

Endpoint daftar dan mutation Program, Activity, Subactivity, serta Indicator
WAJIB membawa `organizationId`. Backend memvalidasi bahwa parent hierarchy berada
pada Organization yang sama. Unit of Measure dan Funding Source tetap berscope
deployment.

---

## 23. Caching

- Authenticated response tidak boleh menjadi public cache.
- Cache key wajib mempertimbangkan user role, scope, dan filter.
- Mutation harus mempunyai strategi invalidation yang jelas.
- Reference data dapat memakai private short-lived cache.
- Official Report artifact immutable dapat memakai long-lived cache dengan authorization tetap diperiksa.

---

## 24. Observability

Setiap request mempunyai `requestId`.

Server mencatat secara terstruktur:

- Request ID.
- Method dan route template.
- Status code.
- Duration.
- Authenticated user ID jika aman.
- Organization context jika relevan.
- Error code.

Server tidak mencatat password, cookie, token, atau seluruh payload sensitif.

---

## 25. OpenAPI Maintenance

Setiap perubahan API wajib:

1. Memperbarui `/api/openapi.yaml`.
2. Memastikan schema request dan response sesuai implementasi.
3. Menambahkan atau memperbarui contoh.
4. Memperbarui generated client jika digunakan.
5. Menjalankan OpenAPI lint/validation.
6. Menjalankan contract test.
7. Memperbarui dokumentasi apabila business behavior berubah.

Operation ID harus unik dan stabil karena dapat digunakan untuk code generation.

---

## 26. Definition of Done API

Sebuah endpoint dianggap selesai jika:

- Tercantum dalam OpenAPI.
- Authentication dan authorization diuji.
- Organization Scope diuji jika relevan.
- Schema dan domain validation diterapkan.
- Error mengikuti standard contract.
- Audit dibuat jika diwajibkan.
- Concurrency/idempotency diterapkan jika relevan.
- Unit/integration/contract test lulus.
- Tidak ada business rule kritis yang hanya diterapkan di frontend.
