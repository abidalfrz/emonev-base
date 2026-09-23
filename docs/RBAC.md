# RBAC SPECIFICATION — BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**Version:** 1.1  
**Last Updated:** 30 Agustus 2026  
**Status:** Baseline Access Control  

---

## 1. Tujuan

Dokumen ini menentukan role, capability, permission, Organization Scope, serta aturan authorization untuk seluruh frontend dan backend E-Monev.

Model efektif:

```text
Authenticated User
+ Active Account
+ Role Capability
+ Organization Scope
+ Resource Ownership
+ Period State
+ Workflow State
= Authorization Decision
```

Backend Go adalah otoritas authorization. Frontend hanya menggunakan hasil backend untuk menampilkan pengalaman yang sesuai.

---

## 2. Prinsip

1. Deny by default.
2. Hanya tiga role baseline.
3. Satu user memiliki satu role utama.
4. Permission adalah capability internal role, bukan role tambahan.
5. Organization Scope diterapkan pada read dan mutation.
6. Mengetahui UUID tidak memberikan akses.
7. Admin tidak dapat melewati workflow pelaporan.
8. Period dan workflow tetap membatasi action meskipun role berhak.
9. Semua perubahan role/scope diaudit.
10. Test authorization wajib menggunakan API langsung, bukan hanya UI.

### Aturan Assignment Scope

- `SATKER` wajib mempunyai tepat satu scope Organization bertipe OPD dengan mode
  `SELF`.
- `PIMPINAN` dan `ADMIN` otomatis mempunyai scope root Institution deployment dengan
  mode `SELF_AND_DESCENDANTS`; Admin tidak memilih OPD untuk kedua role tersebut.
- Ketika role berubah, backend menormalkan scope dalam transaksi yang sama. Perubahan
  ke Satker tanpa OPD aktif ditolak.

---

## 3. Baseline Roles

### SATKER

Pelaksana pelaporan pada Organization Scope sendiri.

Kapabilitas utama:

- Melihat target dan pagu terkait.
- Melihat Monitoring Item scope sendiri.
- Mengisi dan menyimpan Draft.
- Submit dan Resubmit.
- Melihat catatan revision.
- Melihat dashboard/laporan scope sendiri.
- Mengunduh report yang diizinkan.
- Melihat checklist monitoring yang diterbitkan untuk Organization Scope sendiri.
- Mengonfirmasi butir checklist setelah persyaratan data lolos validasi sistem.

### PIMPINAN

Monitoring eksekutif dan pengambil keputusan pelaporan pada Organization Scope kewenangannya.

Kapabilitas utama:

- Dashboard agregat dan drill-down.
- Melihat detail submission.
- Start Review.
- Request Revision.
- Verify sebagai keputusan final.
- Re-open Submission Verified.
- Membuat dan melihat Official Report.
- Membuat, mengubah Draft, menerbitkan, dan memantau progres checklist monitoring per OPD.

### ADMIN

Pengelola konfigurasi dan operasional aplikasi.

Kapabilitas utama:

- Profil/branding Institution.
- User, role, dan Organization Scope.
- Organization hierarchy.
- Fiscal Year dan Period.
- Master data.
- Target dan Budget Version.
- Import.
- Audit Trail.
- Re-open administratif sesuai capability.
- Generate report untuk kebutuhan administrasi jika diizinkan.

Admin tidak mengisi Actual Satker dan tidak menjalankan review/verify normal.

---

## 4. Role Keys

Canonical enum:

```text
SATKER
PIMPINAN
ADMIN
```

Dilarang membuat role baseline lain seperti role khusus review atau viewing. Aktivitas tersebut adalah capability role Pimpinan.

---

## 5. Permission Catalog

### Authentication

```text
account.read_self
account.change_password
```

### Institution

```text
institution.read
institution.update_profile
institution.update_branding
```

### Identity

```text
user.read
user.create
user.update
user.activate
user.deactivate
user.reset_password
user.assign_role
user.assign_scope
role.read
```

### Organization

```text
organization.read
organization.create
organization.update
organization.activate
organization.deactivate
```

### Period

```text
fiscal_year.read
fiscal_year.manage
period.read
period.manage
period.open
period.close
period.reopen
```

### Master Data

```text
program.read
program.manage
activity.read
activity.manage
subactivity.read
subactivity.manage
indicator.read
indicator.manage
reference_data.read
reference_data.manage
```

### Target dan Budget

```text
target.read
target.manage
budget.read
budget.manage
budget.revise
severity_threshold.read
severity_threshold.manage
```

### Monitoring dan Realisasi

```text
monitoring_item.read
checklist.read_assigned
checklist.confirm
checklist.manage
checklist.publish
realization.read
realization.save_draft
submission.submit
submission.start_review
submission.request_revision
submission.resubmit
submission.verify
submission.reopen
```

### Dashboard dan Report

```text
dashboard.satker.read
dashboard.pimpinan.read
dashboard.completeness.read
report.preview
report.official.generate
report.read
report.download
```

### Import dan Audit

```text
import.create
import.preview
import.confirm
import.read
audit.read
```

---

## 6. Role-Permission Matrix

Legenda: `✓` diizinkan, `S` diizinkan dengan Organization Scope, `—` ditolak, `K` capability khusus/terkontrol.

### Account dan Configuration

| Permission | Satker | Pimpinan | Admin |
|---|:---:|:---:|:---:|
| `account.read_self` | ✓ | ✓ | ✓ |
| `account.change_password` | ✓ | ✓ | ✓ |
| `institution.read` | Public terbatas | Public terbatas | ✓ |
| `institution.update_profile` | — | — | ✓ |
| `institution.update_branding` | — | — | ✓ |

### User dan Organization

| Permission | Satker | Pimpinan | Admin |
|---|:---:|:---:|:---:|
| `user.read` | — | — | ✓ |
| `user.create/update` | — | — | ✓ |
| `user.activate/deactivate` | — | — | ✓ |
| `user.reset_password` | — | — | ✓ |
| `user.assign_role` | — | — | ✓ |
| `user.assign_scope` (Satker saja) | — | — | ✓ |
| `role.read` | — | — | ✓ |
| `organization.read` | S | S | ✓ |
| `organization.create/update` | — | — | ✓ |
| `organization.activate/deactivate` | — | — | ✓ |

### Planning

| Permission | Satker | Pimpinan | Admin |
|---|:---:|:---:|:---:|
| `fiscal_year.read` | ✓ | ✓ | ✓ |
| `fiscal_year.manage` | — | — | ✓ |
| `period.read` | ✓ | ✓ | ✓ |
| `period.manage/open/close/reopen` | — | — | ✓ |
| Master data read | S | S | ✓ |
| Master data manage | — | — | ✓ |
| `target.read` | S | S | ✓ |
| `target.manage` | — | S | — |
| `budget.read` | S | S | ✓ |
| `budget.manage/revise` | — | S | — |
| `severity_threshold.read` | S | S | ✓ |
| `severity_threshold.manage` | — | S | — |

### Monitoring dan Workflow

| Permission | Satker | Pimpinan | Admin |
|---|:---:|:---:|:---:|
| `monitoring_item.read` | S | S | K |
| `realization.read` | S | S | K |
| `realization.save_draft` | S | — | — |
| `submission.submit` | S | — | — |
| `submission.start_review` | — | S | — |
| `submission.request_revision` | — | S | — |
| `submission.resubmit` | S | — | — |
| `submission.verify` | — | S | — |
| `submission.reopen` | — | S | K |

`K` berarti capability administratif yang harus diaktifkan pada endpoint/use case terkait, bukan hak unrestricted untuk mengubah Actual.

### Dashboard, Report, Import, Audit

| Permission | Satker | Pimpinan | Admin |
|---|:---:|:---:|:---:|
| `dashboard.satker.read` | S | — | — |
| `dashboard.pimpinan.read` | — | S | — |
| `dashboard.completeness.read` | S | S | K |
| `report.preview` | S | S | K |
| `report.official.generate` | — | S | K |
| `report.read/download` | S | S | K |
| `import.*` | — | — | ✓ |
| `audit.read` | — | — | ✓ |

---

## 7. Organization Scope Model

### Explicit Assignment

User mendapat satu atau beberapa Organization Scope melalui `user_organization_scopes`.

```text
User Andi
Role: SATKER
Scope: Dinas PUPR
```

### Multiple Scope

```text
User Kepala Bappeda
Role: PIMPINAN
Scope:
- Dinas PUPR
- Dinas Kesehatan
- Dinas Pendidikan
```

### Empty Scope

Scope kosong berarti user tidak dapat mengakses resource organization-scoped. Scope kosong tidak pernah berarti semua Organization.

### Hierarchy Scope

Scope assignment mempunyai mode eksplisit:

- `SELF`: hanya Organization tersebut.
- `SELF_AND_DESCENDANTS`: Organization dan seluruh child aktif.

Mode hierarchy harus disimpan dan dievaluasi backend. Client tidak menghitung descendant sebagai sumber kebenaran.

### Institution-wide Scope

Jika Pimpinan perlu seluruh Organization, gunakan assignment root dengan `SELF_AND_DESCENDANTS` atau flag/capability yang eksplisit. Jangan mengandalkan scope kosong.

---

## 8. Resource Scope Mapping

| Resource | Scope Source |
|---|---|
| Organization | `organization.id` atau hierarchy descendant. |
| Activity | `activity.organization_id`. |
| Monitoring Item | `monitoring_item.organization_id`. |
| Target | `target.organization_id`. |
| Budget | `budget.organization_id`. |
| Realization | Organization dari Monitoring Item. |
| Submission | Organization dari Monitoring Item. |
| Evaluation | Organization dari Submission. |
| Report | Filter/snapshot Organization. |
| Audit Event | Organization jika event scoped. |

Organization relation tidak boleh berasal hanya dari input client; backend menelusuri ownership dari database.

---

## 9. Authorization Algorithm

Untuk setiap request protected:

```text
1. Validasi session.
2. Pastikan user ACTIVE.
3. Muat role dan permission mapping.
4. Pastikan endpoint/action diizinkan role.
5. Muat resource beserta organization ownership.
6. Pastikan Organization berada dalam effective scope.
7. Validasi Period State.
8. Validasi Workflow State.
9. Jalankan domain validation.
10. Allow atau deny.
```

Langkah 4–8 tidak boleh hanya dilakukan di middleware generik jika memerlukan data domain; application service tetap bertanggung jawab.

---

## 10. Endpoint-Role Mapping

### Public

```text
POST /auth/login
POST /auth/forgot-password
POST /auth/reset-password
GET  /institution/public-config
```

### Semua Authenticated Role

```text
POST /auth/logout
GET  /auth/me
POST /auth/change-password
GET  /monitoring-items/{id}    sesuai scope/capability
GET  /reports/{id}             sesuai ownership/scope
```

### Satker

```text
PUT  /monitoring-items/{id}/realization-draft
POST /submissions/{id}/submit
POST /submissions/{id}/resubmit
GET  /dashboards/satker/summary
```

### Pimpinan

```text
POST /submissions/{id}/start-review
POST /submissions/{id}/request-revision
POST /submissions/{id}/verify
POST /submissions/{id}/reopen
GET  /dashboards/pimpinan/*
POST /reports/official
GET/POST/PUT /pimpinan/targets/*
GET/POST     /pimpinan/budgets/*
GET/PUT      /pimpinan/severity-thresholds/*
```

### Admin

```text
/institution/profile
/institution/branding
/admin/users/*
/admin/organizations/*
/admin/fiscal-years/*
/admin/periods/*
/admin/programs/*
/admin/activities/*
/admin/subactivities/*
/admin/indicators/*
/admin/units-of-measure/*
/admin/funding-sources/*
/admin/imports/*
/admin/audit-events/*
```

OpenAPI `x-required-roles` menjadi dokumentasi, bukan enforcement runtime otomatis kecuali generator/middleware mengimplementasikannya dengan benar.

---

## 11. Workflow Authorization

| Action | Role | Scope | Required State | Required Period |
|---|---|---|---|---|
| Save Draft | Satker | Monitoring Item | Draft/Revision Requested | Open |
| Submit | Satker | Submission | Draft | Open |
| Start Review | Pimpinan | Submission | Submitted/Resubmitted | Open |
| Request Revision | Pimpinan | Submission | In Review | Open |
| Resubmit | Satker | Submission | Revision Requested | Open |
| Verify | Pimpinan | Submission | In Review | Open |
| Re-open | Pimpinan/Admin | Submission | Verified | Open |

Role authorization tidak cukup tanpa status dan Period validation.

---

## 12. Admin Boundaries

Admin dapat mengelola konfigurasi tetapi tidak boleh:

- Mengisi Actual melalui endpoint normal.
- Mengubah status melalui generic PATCH.
- Menetapkan data langsung Verified.
- Mengubah Realization Revision yang sudah Verified.
- Mengubah Report Snapshot.
- Mengubah/menghapus Audit Event.
- Mengakses password, session ID, atau secret.

Re-open administratif adalah exception terkontrol dan tetap memerlukan reason, Period Open, revision baru, serta audit.

---

## 13. Frontend Rules

- Navigation ditampilkan berdasarkan role/capability response.
- Tidak ada role switcher pada login, header, dashboard, atau halaman terproteksi.
- Satu session aktif merepresentasikan satu akun dengan satu role utama.
- Pergantian akun/role wajib melalui Logout lalu login kembali.
- `/` mengarahkan anonymous ke `/login` dan authenticated user ke landing role:
  `/satker`, `/pimpinan`, atau `/admin`.
- Tombol action mengikuti `allowedActions` dari API.
- Route guard meningkatkan UX, bukan enforcement keamanan.
- Frontend tidak menyimpan daftar scope sebagai satu-satunya sumber kebenaran.
- Response 401 mengarahkan login; 403/404 ditampilkan tanpa membocorkan resource.
- UI tidak menyediakan role selain tiga baseline.

Pada local frontend, mock auth adapter boleh digunakan untuk mensimulasikan aturan di
atas. Mock session tidak boleh disebut atau diperlakukan sebagai secure server session.

---

## 14. Repository/Query Rules

Query scoped harus memakai salah satu pola aman:

```sql
WHERE resource.organization_id = ANY($effective_scope)
```

atau join ke effective hierarchy scope.

Dilarang:

```text
Load by ID
→ percaya organizationId dari request
→ update
```

Gunakan:

```text
Load by ID within effective scope
→ authorize action
→ update in transaction
```

---

## 15. Audit Requirements

Wajib diaudit:

- Login/logout yang relevan.
- User create/update/activate/deactivate.
- Role change.
- Scope change.
- Organization/master configuration.
- Target/Budget change.
- Period open/close/reopen.
- Semua workflow transition.
- Import dan Official Report.

Audit record menyimpan actor, action, entity, scope, timestamp, request ID, dan reason jika diperlukan.

---

## 16. Error Behavior

| Kondisi | Response |
|---|---|
| Tidak ada session | 401 `AUTHENTICATION_REQUIRED` |
| Role tidak memiliki capability | 403 `AUTHORIZATION_DENIED` |
| Organization di luar scope | 404 `RESOURCE_NOT_FOUND` atau 403 sesuai kebijakan |
| Status/Period tidak mengizinkan | 409/422 domain error |

Resource ID di luar scope SEBAIKNYA diperlakukan sama seperti resource tidak ditemukan untuk mencegah enumeration.

---

## 17. Minimum Security Tests

### Satker

- Tidak dapat membaca Organization lain.
- Tidak dapat mengubah Organization lain.
- Tidak dapat review atau verify.
- Tidak dapat mengubah Submitted/In Review/Verified.

### Pimpinan

- Tidak dapat review di luar scope.
- Tidak dapat Verify selain dari In Review.
- Tidak dapat mengelola user/master data.
- Hanya dapat mengelola target, pagu, dan threshold dalam Organization Scope.
- Re-open wajib reason dan Period Open.

### Admin

- Tidak dapat mengubah Audit Event.
- Tidak dapat mengubah status melalui generic update.
- Tidak dapat mengedit Actual Verified.
- Tidak dapat membuat/mengubah target, pagu, atau threshold.
- Perubahan role/scope tercatat audit.

### Cross-cutting

- UUID tampering.
- Parent/child hierarchy scope.
- Scope kosong.
- User inactive dengan session lama.
- Cache tidak membocorkan scope.
- Report download memeriksa ownership/scope.

---

## 18. Perubahan RBAC

Perubahan role/capability wajib memperbarui:

- PRD jika perilaku pengguna berubah.
- Dokumen ini.
- OpenAPI `x-required-roles`.
- Permission seed/migration.
- Navigation/route guard.
- Application service authorization.
- Authorization tests.
- Audit policy.
