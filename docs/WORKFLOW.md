# WORKFLOW SPECIFICATION — BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**Version:** 1.0  
**Last Updated:** 29 Agustus 2026  
**Status:** Baseline Workflow  

---

## 1. Tujuan

Dokumen ini menjadi sumber tunggal lifecycle Submission dan Realization Revision. Implementasi backend, frontend, database, OpenAPI, audit, dan test harus mengikuti state dan transition di sini.

Workflow submission berbeda dari Period State dan background job status.

---

## 2. Status Model

### Submission Status

```text
DRAFT
SUBMITTED
IN_REVIEW
REVISION_REQUESTED
RESUBMITTED
VERIFIED
```

### Period State

```text
OPEN
CLOSED
```

### Job Status

```text
QUEUED
PROCESSING
COMPLETED
FAILED
```

Job Status hanya untuk import/export dan tidak boleh digunakan sebagai Submission Status.

---

## 3. State Diagram

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SUBMITTED: Satker / Submit
    SUBMITTED --> IN_REVIEW: Pimpinan / Start Review
    IN_REVIEW --> REVISION_REQUESTED: Pimpinan / Request Revision
    REVISION_REQUESTED --> RESUBMITTED: Satker / Resubmit
    RESUBMITTED --> IN_REVIEW: Pimpinan / Start Review
    IN_REVIEW --> VERIFIED: Pimpinan / Verify
    VERIFIED --> REVISION_REQUESTED: Pimpinan atau Admin / Re-open
```

`VERIFIED` adalah status final workflow normal. Re-open merupakan exceptional transition untuk koreksi data resmi.

Checklist monitoring mempunyai lifecycle konfigurasi terpisah `DRAFT → PUBLISHED` dan
tidak menambah Submission Status. Pimpinan memiliki definisi checklist, sedangkan
Satker dalam Organization Scope yang dituju melengkapi data dan mengonfirmasi butir.
Konfirmasi hanya valid untuk versi data operasional saat itu; perubahan data atau
`REVISION_REQUESTED` membatalkan konfirmasi dan mewajibkan konfirmasi ulang.

---

## 4. Definisi Status

### DRAFT

**Makna:** Satker sedang mengisi realisasi dan belum mengirim laporan.

**Editable:** Ya, oleh Satker dalam Organization Scope dan Period `OPEN`.

**Data resmi:** Tidak.

**Action tersedia:**

- Save Draft.
- Submit.

### SUBMITTED

**Makna:** Satker telah mengirim laporan dan menunggu Pimpinan memulai review.

**Editable oleh Satker:** Tidak.

**Data resmi:** Tidak.

**Action tersedia:** Start Review oleh Pimpinan.

### IN_REVIEW

**Makna:** Pimpinan sedang memeriksa target, actual, deviation, severity, catatan, dan revision history.

**Editable oleh Satker:** Tidak.

**Data resmi:** Tidak.

**Action tersedia:**

- Request Revision.
- Verify.

### REVISION_REQUESTED

**Makna:** Pimpinan atau proses re-open meminta Satker memperbaiki data.

**Editable:** Ya, oleh Satker dalam scope dan Period `OPEN`.

**Data resmi aktif:** Tidak. Revision Verified lama tetap dipertahankan jika status berasal dari re-open.

**Action tersedia:**

- Save Draft correction tanpa mengubah status.
- Resubmit.

### RESUBMITTED

**Makna:** Satker telah mengirim ulang data yang diperbaiki.

**Editable oleh Satker:** Tidak.

**Data resmi:** Tidak untuk revision aktif.

**Action tersedia:** Start Review oleh Pimpinan.

### VERIFIED

**Makna:** Pimpinan telah memeriksa, menerima, dan menetapkan submission sebagai data resmi.

**Editable:** Tidak.

**Data resmi:** Ya.

**Action tersedia:** Re-open oleh Pimpinan/Admin berizin jika koreksi diperlukan.

**Dampak:**

- Revision menjadi immutable/read-only.
- Dapat digunakan dalam Official Report.
- Dihitung dalam kelengkapan resmi.
- Menyimpan `verified_by` dan `verified_at`.

---

## 5. Allowed Transition Matrix

| ID | From | Action | To | Role | Reason | Period |
|---|---|---|---|---|---|---|
| WT-01 | Draft | Submit | Submitted | Satker | Tidak | Open |
| WT-02 | Submitted | Start Review | In Review | Pimpinan | Tidak | Open |
| WT-03 | In Review | Request Revision | Revision Requested | Pimpinan | Wajib | Open |
| WT-04 | Revision Requested | Resubmit | Resubmitted | Satker | Tidak | Open |
| WT-05 | Resubmitted | Start Review | In Review | Pimpinan | Tidak | Open |
| WT-06 | In Review | Verify | Verified | Pimpinan | Catatan opsional | Open |
| WT-07 | Verified | Re-open | Revision Requested | Pimpinan/Admin berizin | Wajib | Open |

Semua transition lain ditolak.

---

## 6. Transition Specifications

### WT-01 — Submit

```text
DRAFT → SUBMITTED
```

**Actor:** Satker.

**Precondition:**

- User aktif dan role Satker.
- Monitoring Item berada dalam Organization Scope.
- Period `OPEN` dan deadline memenuhi kebijakan.
- Target tersedia untuk dimension/value type aktif.
- Field wajib lengkap.
- Numeric/date valid.
- Cause/follow-up memenuhi aturan severity.
- Concurrency version cocok.

**Side effect:**

- Set `submitted_by` dan `submitted_at`.
- Realization Revision menjadi read-only bagi Satker.
- Workflow Event dan Audit Event dibuat.

**Endpoint:** `POST /submissions/{id}/submit`

### WT-02 — Start Review dari Submitted

```text
SUBMITTED → IN_REVIEW
```

**Actor:** Pimpinan.

**Precondition:**

- Organization dalam scope Pimpinan.
- Period `OPEN`.
- Status tepat `SUBMITTED`.

**Side effect:**

- Mencatat actor/waktu mulai review.
- Workflow Event dan Audit Event dibuat.

**Endpoint:** `POST /submissions/{id}/start-review`

### WT-03 — Request Revision

```text
IN_REVIEW → REVISION_REQUESTED
```

**Actor:** Pimpinan.

**Precondition:**

- Organization dalam scope.
- Period `OPEN`.
- Reason non-empty.

**Side effect:**

- Review comment/reason tersimpan.
- Satker dapat mengedit revision aktif.
- Work Queue Satker menampilkan Revision Requested.
- Workflow Event dan Audit Event dibuat.

**Endpoint:** `POST /submissions/{id}/request-revision`

### WT-04 — Resubmit

```text
REVISION_REQUESTED → RESUBMITTED
```

**Actor:** Satker.

**Precondition:** Sama dengan Submit, ditambah revision telah diperbaiki.

**Side effect:**

- Set resubmitted actor/time.
- Data kembali read-only bagi Satker.
- Workflow Event dan Audit Event dibuat.

**Endpoint:** `POST /submissions/{id}/resubmit`

### WT-05 — Start Review dari Resubmitted

```text
RESUBMITTED → IN_REVIEW
```

**Actor:** Pimpinan.

Pimpinan harus dapat membandingkan nilai revision terbaru dengan sebelumnya.

**Endpoint:** `POST /submissions/{id}/start-review`

### WT-06 — Verify

```text
IN_REVIEW → VERIFIED
```

**Actor:** Pimpinan.

**Precondition:**

- Organization dalam scope.
- Period `OPEN`.
- Submission masih `IN_REVIEW`.
- Seluruh validation final lulus.
- Confirmation `true`.
- Concurrency/idempotency valid.

**Side effect:**

- Revision aktif menjadi data resmi dan immutable.
- Set `verified_by` dan `verified_at`.
- Monitoring Item masuk kelengkapan resmi.
- Workflow Event dan Audit Event dibuat.
- Dashboard/report read model di-invalidasi atau diperbarui.

**Endpoint:** `POST /submissions/{id}/verify`

### WT-07 — Re-open

```text
VERIFIED → REVISION_REQUESTED
```

**Actor:** Pimpinan atau Admin yang memiliki capability re-open.

**Precondition:**

- Organization dalam scope/kewenangan.
- Period `OPEN`.
- Reason non-empty.
- Submission tepat `VERIFIED`.

**Side effect:**

- Revision Verified lama tetap immutable.
- Realization Revision baru dibuat dari snapshot nilai terakhir.
- Revision baru menjadi aktif dengan status `REVISION_REQUESTED`.
- Official Report lama tetap immutable.
- Workflow Event dan Audit Event dibuat dengan reason.

**Endpoint:** `POST /submissions/{id}/reopen`

---

## 7. Editability Matrix

| Status | Satker Read | Satker Edit | Pimpinan Read | Pimpinan Transition | Admin Read | Admin Transition |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Draft | ✓ | ✓ | Sesuai kebutuhan | — | ✓ | — |
| Submitted | ✓ | — | ✓ | Start Review | ✓ | — |
| In Review | ✓ | — | ✓ | Revision/Verify | ✓ | — |
| Revision Requested | ✓ | ✓ | ✓ | — | ✓ | — |
| Resubmitted | ✓ | — | ✓ | Start Review | ✓ | — |
| Verified | ✓ | — | ✓ | Re-open | ✓ | Re-open berizin |

Admin tidak mengubah Actual secara langsung melalui proses normal.

---

## 8. Period Interaction

### Period OPEN

Transition dan edit diperbolehkan jika role, scope, status, dan validation juga mengizinkan.

### Period CLOSED

Semua mutation pelaporan ditolak, termasuk:

- Save Draft.
- Submit/resubmit.
- Start Review.
- Request Revision.
- Verify.
- Re-open Submission.

Read, dashboard, dan report tetap tersedia sesuai authorization.

### Koreksi setelah Period CLOSED

```text
Admin menyiapkan master data dan Re-open Period dengan reason
→ Pimpinan memastikan Target, Pagu, dan Threshold sesuai scope
→ Period OPEN
→ Pimpinan/Admin Re-open Submission Verified dengan reason
→ Revision Requested
→ Satker memperbaiki
→ Resubmitted
→ In Review
→ Verified
```

Re-open Period tidak otomatis mengubah Submission.

---

## 9. Revision Model

### Revision Normal

Request Revision sebelum Verified memperbarui revision aktif dengan history perubahan yang terjaga.

### Revision setelah Verified

Re-open membuat revision baru:

```text
Realization Revision 1 — VERIFIED — immutable
        ↓ Re-open
Realization Revision 2 — REVISION_REQUESTED — active
        ↓ Resubmit/Review/Verify
Realization Revision 2 — VERIFIED — immutable
```

Submission/Monitoring Item harus dapat menentukan:

- Revision aktif.
- Revision resmi terbaru.
- Seluruh revision historis.

---

## 10. Workflow Event

Setiap transition membuat record append-only:

```text
id
submission_id
realization_revision_id
action
from_status
to_status
actor_id
organization_id
reason
occurred_at
request_id
```

Workflow Event tidak menggantikan Audit Event. Workflow Event menyimpan lifecycle domain; Audit Event menyimpan jejak sistem yang lebih umum.

---

## 11. Idempotency dan Concurrency

### Idempotency

Action transition menerima `Idempotency-Key`.

- Key dan payload sama mengembalikan hasil logical action yang sama.
- Key sama dengan payload berbeda ditolak.
- Retry jaringan tidak membuat transition ganda.

### Concurrency

Transition harus melakukan compare-and-set terhadap status/version saat ini.

Jika dua Pimpinan memproses Submission yang sama:

- Satu transition berhasil.
- Transition kedua melihat version/status baru dan ditolak dengan conflict.

---

## 12. Error Codes

| Code | Kondisi |
|---|---|
| `AUTHENTICATION_REQUIRED` | Session tidak valid. |
| `AUTHORIZATION_DENIED` | Role tidak dapat melakukan action. |
| `ORGANIZATION_SCOPE_DENIED` | Resource di luar scope. |
| `PERIOD_NOT_OPEN` | Period Closed. |
| `WORKFLOW_TRANSITION_NOT_ALLOWED` | From/action tidak sesuai. |
| `SUBMISSION_ALREADY_VERIFIED` | Mutation data Verified tanpa re-open. |
| `VALIDATION_FAILED` | Precondition data tidak terpenuhi. |
| `CONCURRENCY_CONFLICT` | Version/status berubah. |
| `IDEMPOTENCY_CONFLICT` | Key digunakan dengan payload berbeda. |

---

## 13. UI Behavior

- UI menampilkan status badge yang konsisten.
- Action hanya ditampilkan jika terdapat dalam `allowedActions` response.
- Disabled button tidak menggantikan backend authorization.
- Verify menampilkan confirmation bahwa data akan menjadi resmi/read-only.
- Request Revision dan Re-open menggunakan modal reason wajib.
- Revision Requested menampilkan catatan Pimpinan kepada Satker.
- Verified menampilkan verified by/at dan status resmi.
- Period Closed menampilkan banner read-only.

---

## 14. Notification Hooks

Notifikasi lanjutan berada di luar core MVP, tetapi workflow menyediakan domain event/hook:

- Submission Submitted → Pimpinan.
- Revision Requested → Satker.
- Resubmitted → Pimpinan.
- Verified → Satker/Pimpinan terkait.
- Re-open → Satker dan Pimpinan terkait.

Kegagalan notifikasi tidak boleh membatalkan transition domain yang sudah commit, kecuali kebijakan deployment menentukan sebaliknya.

---

## 15. Minimum Automated Tests

### Allowed Transition

- Draft → Submitted.
- Submitted → In Review.
- In Review → Revision Requested.
- Revision Requested → Resubmitted.
- Resubmitted → In Review.
- In Review → Verified.
- Verified → Revision Requested melalui re-open.

### Forbidden Transition

- Draft → Verified.
- Submitted → Verified.
- Revision Requested → Verified.
- Verified → Submitted.
- Verified mutation tanpa re-open.

### Authorization

- Satker tidak dapat Start Review/Verify/Re-open.
- Pimpinan tidak mengubah Draft Actual.
- Scope mismatch ditolak pada semua transition.
- Admin tidak memaksa status melalui generic update.

### Period

- Semua mutation ditolak ketika Closed.
- Re-open Period saja tidak membuka Verified.

### History

- Workflow Event dan Audit Event dibuat.
- Re-open mempertahankan revision Verified lama.
- Official Report lama tidak berubah.

---

## 16. Perubahan Workflow

Menambah/menghapus status atau transition adalah breaking business change dan wajib memperbarui:

1. PRD dan Design Decision.
2. Glossary.
3. Business Rules.
4. RBAC.
5. Database Design dan migration.
6. OpenAPI enum/endpoint.
7. UI dan status badge.
8. Dashboard/completeness/report rule.
9. Automated tests.
