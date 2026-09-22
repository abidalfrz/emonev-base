# BUSINESS RULES — BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**Version:** 1.0  
**Last Updated:** 29 Agustus 2026  
**Status:** Baseline Business Rules  

---

## 1. Tujuan

Dokumen ini menerjemahkan kebutuhan PRD menjadi aturan bisnis yang dapat diimplementasikan dan diuji. Aturan berlaku pada frontend, backend, database, import, dashboard, dan laporan; backend Go tetap menjadi otoritas final.

Setiap perubahan aturan harus diselaraskan dengan:

- `docs/PRD.md`
- `docs/GLOSSARY.md`
- `docs/WORKFLOW.md`
- `docs/RBAC.md`
- `docs/DATABASE_DESIGN.md`
- `api/openapi.yaml`

---

## 2. Konvensi

### Requirement Level

| Kata | Arti |
|---|---|
| WAJIB | Harus dipenuhi; pelanggaran harus ditolak. |
| TIDAK BOLEH | Dilarang; pelanggaran harus ditolak. |
| SEBAIKNYA | Default yang direkomendasikan dan hanya disimpangi dengan alasan terdokumentasi. |
| DAPAT | Kemampuan opsional atau configurable. |

### Domain Enum

```text
Role:
SATKER | PIMPINAN | ADMIN

Submission Status:
DRAFT | SUBMITTED | IN_REVIEW | REVISION_REQUESTED | RESUBMITTED | VERIFIED

Period State:
OPEN | CLOSED

Dimension:
PERFORMANCE | FINANCIAL

Value Type:
PERIODIC | CUMULATIVE
```

---

## 2.1 Traceability ke Business Rules PRD

ID `BR-01`–`BR-21` tetap dimiliki PRD. Dokumen ini menggunakan prefix domain agar tidak mendefinisikan ulang ID yang sama dengan arti berbeda.

| PRD Rule | Detailed Rules |
|---|---|
| BR-01 | TGT-01, MON-01 |
| BR-02 | PER-01 |
| BR-03 | ORG-03 |
| BR-04 | IND-01 |
| BR-05 | CAL-03 |
| BR-06 | WFL-01 dan validation pada WT-01/WT-04 |
| BR-07 | WFL-03 |
| BR-08 | WFL-05, WFL-06 |
| BR-09 | AUD-01, AUD-02 |
| BR-10 | INST-02 |
| BR-11 | CAL-01 |
| BR-12 | TGT-02, REA-01 |
| BR-13 | BGT-03, IND-03 |
| BR-14 | WFL-01, WFL-02 |
| BR-15 | WFL-05 |
| BR-16 | WFL-06 |
| BR-17 | INST-01 |
| BR-18 | BGT-01 |
| BR-19 | RPT-02, RPT-03 |
| BR-20 | CAL-03 |
| BR-21 | AUD-01, AUD-04 |

---

## 3. Institution dan Deployment

### INST-01 — Satu Institution per Deployment

Satu deployment WAJIB mempunyai tepat satu Institution aktif.

**Implikasi:**

- API tidak menyediakan create/delete Institution untuk pengguna aplikasi.
- Institution dibuat melalui bootstrap deployment.
- Admin hanya mengubah profil, branding, terminology, dan kontak.
- Perubahan Institution wajib diaudit.
- Report Snapshot lama tidak berubah saat branding diperbarui.

**Error:** `INSTITUTION_ALREADY_EXISTS`

### INST-02 — Terminology Configurable

Kode, API, dan database WAJIB menggunakan canonical term `Organization`. Label UI DAPAT dikonfigurasi menjadi OPD, Satker, Unit Kerja, atau istilah lain.

**Dilarang:** membuat tabel atau authorization rule yang terikat pada nama `opd` atau `satker`.

---

## 4. Organization

### ORG-01 — Organization Hierarchy Valid

Organization DAPAT memiliki parent. Hierarchy TIDAK BOLEH:

- Menjadikan Organization sebagai parent dirinya sendiri.
- Membentuk siklus.
- Mengacu pada Institution lain.
- Menggunakan parent inactive untuk Organization baru tanpa kebijakan eksplisit.

**Error:** `ORGANIZATION_HIERARCHY_INVALID`

### ORG-02 — Organization Tidak Dihapus jika Digunakan

Organization yang sudah direferensikan oleh user scope, Activity, Monitoring Item, Target, Budget, Realization, Report Snapshot, atau Audit Event TIDAK BOLEH dihapus secara permanen.

Gunakan status `INACTIVE`. Data historis tetap dapat dibaca.

### ORG-03 — Organization Scope Wajib

Semua resource pelaporan WAJIB dapat ditelusuri ke Organization. Backend WAJIB memeriksa Organization Scope pada setiap read dan mutation.

**Contoh valid:** Satker Dinas PUPR mengubah Draft Dinas PUPR.

**Contoh tidak valid:** Satker Dinas PUPR mengakses Monitoring Item Dinas Kesehatan dengan mengganti UUID.

**Error:** `ORGANIZATION_SCOPE_DENIED` atau `RESOURCE_NOT_FOUND` sesuai kebijakan disclosure.

---

## 5. User dan Role

### IAM-01 — Tiga Role Baseline

Role baseline hanya:

- `SATKER`
- `PIMPINAN`
- `ADMIN`

Sistem TIDAK BOLEH membuat role tambahan melalui UI baseline.

### IAM-02 — Satu Role Utama per User

Satu user memiliki satu role utama. Kapabilitas diperoleh dari role tersebut dan dibatasi Organization Scope.

Perubahan role/scope:

- Hanya dilakukan Admin.
- Wajib diaudit.
- Berlaku pada request berikutnya.
- DAPAT mencabut session aktif berdasarkan kebijakan keamanan.

### IAM-03 — Scope Mengikuti Role

- User `SATKER` wajib memiliki tepat satu scope OPD aktif dengan mode `SELF`.
- User `PIMPINAN` dan `ADMIN` otomatis menggunakan root Institution deployment dengan
  mode `SELF_AND_DESCENDANTS`; scope tersebut tidak dipilih manual.
- Perubahan role ke `SATKER` tanpa OPD ditolak.
- Perubahan role dari `SATKER` ke `PIMPINAN` atau `ADMIN` mengganti scope OPD menjadi
  scope Institution dalam mutation yang sama.
- Backend mengabaikan scope OPD yang dikirim untuk `PIMPINAN`/`ADMIN` dan selalu
  menormalisasinya ke Institution aktif.

### IAM-04 — Akun Inactive Tidak Dapat Login

User `INACTIVE` tidak dapat membuat session baru. Session aktif SEBAIKNYA dicabut saat user dinonaktifkan.

**Error:** `ACCOUNT_INACTIVE`

---

## 6. Master Data

### MST-01 — Admin Mengelola Master Data

Admin mengelola:

- Program.
- Activity/Kegiatan.
- Subactivity/Subkegiatan.
- Tolok Ukur.
- Indicator.
- Unit of Measure.
- Funding Source.

Satker menggunakan master data yang sudah ditetapkan untuk pelaporan dan tidak mengubah nomenklatur resmi.

Untuk Program, Activity, Subactivity, Tolok Ukur, dan Indicator, Admin WAJIB memilih OPD
terlebih dahulu. Data dan pilihan induk hanya boleh berasal dari OPD aktif yang
sama. Unit of Measure dan Funding Source tetap merupakan referensi global.

### MST-02 — Business Code Unik

Kode master data WAJIB unik pada business scope yang ditentukan:

- Program: unik dalam Organization/OPD dan Tahun sesuai model implementasi.
- Activity: unik dalam Program dan Organization.
- Subactivity: unik dalam Activity.
- Indicator: unik dalam planning node terkait.
- Unit/Funding Source: unik dalam deployment.

**Error:** `DUPLICATE_RESOURCE`

### MST-03 — Master Data yang Digunakan Tidak Dihapus

Master data yang sudah digunakan TIDAK BOLEH dihapus secara permanen. Gunakan `ACTIVE/INACTIVE`.

Inactive berarti:

- Tidak dipilih untuk transaksi baru.
- Tetap tampil pada histori.
- Tidak otomatis menghapus Monitoring Item aktif yang sudah terbentuk.

---

## 7. Tahun Anggaran dan Periode

### PER-01 — Realisasi Memiliki Tahun dan Periode

Setiap Monitoring Item, Target, Budget, dan Realization WAJIB terkait Tahun Anggaran yang valid. Realization dan Submission WAJIB terkait Period.

### PER-02 — Periode Berada dalam Tahun Anggaran

Tanggal awal/akhir Period harus berada dalam rentang Fiscal Year. Tanggal awal tidak boleh melebihi tanggal akhir.

### PER-03 — Period State Mengendalikan Mutation

Period State baseline:

- `OPEN`: mutation pelaporan diperbolehkan jika status dan role juga mengizinkan.
- `CLOSED`: seluruh mutation pelaporan ditolak.

Membuka kembali Period tidak otomatis membuka Submission `VERIFIED`.

**Error:** `PERIOD_NOT_OPEN`

### PER-04 — Re-open Periode Memerlukan Alasan

Re-open Period `CLOSED` menjadi `OPEN` hanya dilakukan Admin, memerlukan alasan, dan menghasilkan Audit Event.

---

## 8. Indicator dan Dimension

### IND-01 — Dimension Aktif

Target, Actual, Deviation, dan dashboard hanya dihitung untuk dimension yang aktif pada Indicator/Monitoring Item.

### IND-02 — Performance Direction Eksplisit

Indicator WAJIB mempunyai salah satu:

- `HIGHER_IS_BETTER`
- `LOWER_IS_BETTER`
- `TARGET_RANGE`

`TARGET_RANGE` wajib mempunyai minimum dan maksimum yang valid.

### IND-03 — Aggregation Method Eksplisit

Indicator WAJIB mempunyai salah satu:

- `SUM`
- `WEIGHTED_AVERAGE`
- `LAST_VALUE`
- `NONE`

Indicator TIDAK BOLEH dirata-rata atau dijumlahkan tanpa metode eksplisit.

`WEIGHTED_AVERAGE` memerlukan weight valid. `NONE` menolak agregasi lintas item.

---

## 9. Target

### TGT-01 — Realisasi Terkait Target Baseline

Realization tidak dapat dibuat atau disubmit tanpa Target yang sesuai:

```text
Organization
+ Indicator
+ Fiscal Year
+ Period
+ Dimension
+ Value Type
```

Target yang dimaksud pada pencocokan Realization adalah Target `PERIOD`. Target
`ANNUAL` menjadi sasaran tahun anggaran dan tidak menggantikan kewajiban Target
periodik untuk pelaporan Realization.

**Error:** `TARGET_NOT_FOUND`

### TGT-02 — Target Tahunan, Periodik, dan Kumulatif Terpisah

Target WAJIB mempunyai `targetHorizon`:

- `ANNUAL`: target satu Fiscal Year; `periodId` dan `valueType` kosong.
- `PERIOD`: target pada satu Period; `periodId` dan `valueType` wajib.

Target Period mempunyai `valueType`:

- `PERIODIC`
- `CUMULATIVE`

Target tahunan, periodik, dan kumulatif tidak boleh saling menimpa atau dicampur dalam satu perhitungan.

### TGT-03 — Perubahan Target Diaudit

Perubahan Target penting wajib mencatat previous/new value, actor, timestamp, dan reason jika pelaporan sudah dimulai.

Perubahan Target setelah terdapat Submission `VERIFIED` membutuhkan kebijakan versioning/rekonsiliasi dan tidak boleh mengubah Report Snapshot lama.

### TGT-04 — Pimpinan Mengelola Target dalam Scope

Target dibuat dan diubah oleh role `PIMPINAN` hanya untuk Organization yang berada
dalam effective scope-nya. Admin dan Satker tidak memiliki permission
`target.manage`. Perubahan wajib memakai optimistic version dan alasan minimal
ketika mengganti baseline yang sudah tersimpan.

### TGT-05 — Target Financial Bukan Pagu

Target `FINANCIAL` pada horizon `PERIOD` adalah persentase rencana penyerapan
anggaran untuk Organization, Kegiatan, Indikator, Tahun, Periode, dan Value Type
tertentu. Nilainya berada pada rentang `0–100%` dan tidak menggantikan Budget
Version. Kombinasi scope tersebut harus unik.

Indikator Financial harus berada di bawah Kegiatan dan Organization yang dipilih.
Sistem boleh menampilkan nominal ekuivalen berdasarkan Pagu aktif, tetapi sumber
kebenaran Target Financial tetap persentase yang ditetapkan Pimpinan.

---

## 10. Budget dan Revisi Pagu

### BGT-01 — Budget Menggunakan Versioning

Perubahan pagu membuat Budget Version baru. Versi lama tidak di-overwrite.

Setiap versi menyimpan:

- Amount dan currency.
- Funding Source.
- Effective date.
- Reason.
- Actor dan timestamp.
- Previous version ID.

### BGT-02 — Budget Menggunakan Decimal Presisi

Nilai uang tidak menggunakan floating point. Currency baseline adalah `IDR`.

### BGT-03 — Budget Diagregasi dengan SUM

Budget dan financial realization dijumlahkan hanya dalam currency dan filter context yang sama.

### BGT-04 — Report Menyimpan Budget Version

Official Report wajib menunjuk Budget Version yang digunakan agar revisi pagu berikutnya tidak mengubah laporan lama.

### BGT-05 — Pimpinan Mengelola Pagu dalam Scope

Pagu awal dan Budget Revision dikelola role `PIMPINAN` dalam Organization Scope.
Admin hanya dapat melihat metadata yang diperlukan untuk audit dan tidak dapat
membuat atau merevisi pagu.

### BGT-06 — Pagu Awal Mengikuti Hierarki Planning

Pagu awal ditetapkan untuk kombinasi unik Organization, Fiscal Year, Activity, dan
Subactivity opsional. Activity wajib berada pada Program dan Organization yang
dipilih; Subactivity, bila diisi, wajib menjadi anak Activity tersebut. Pembuatan
Budget dan Budget Version 1 merupakan satu operasi atomik dan menghasilkan audit
event `BUDGET_CREATED`. Kombinasi yang sudah tersedia hanya dapat diubah melalui
Budget Revision.

---

## 11. Monitoring Item

### MON-01 — Monitoring Item Dibentuk dari Planning Baseline

Monitoring Item dibentuk dari master data yang dikelola Admin serta target dan pagu
yang ditetapkan Pimpinan, bukan secara bebas oleh Satker.

Identitas baseline:

```text
Organization
+ Activity/Subactivity
+ Indicator
+ Fiscal Year
+ Period
```

Kombinasi aktif yang sama tidak boleh menghasilkan Monitoring Item duplikat.

### MON-02 — Monitoring Item Wajib Menentukan Kewajiban Laporan

Monitoring Item mempunyai flag/status apakah wajib dilaporkan. Hanya item aktif dan wajib pada filter context yang menjadi denominator kelengkapan.

### MON-03 — Ownership Tidak Berubah setelah Pelaporan

Organization atau planning identity Monitoring Item tidak boleh dipindahkan setelah mempunyai Realization/Submission. Koreksi struktur dilakukan melalui migrasi terkontrol dengan audit.

---

## 12. Realisasi

### REA-01 — Actual Periodik dan Kumulatif Disimpan Terpisah

Actual WAJIB mempunyai Dimension dan Value Type. Nilai periodik tidak menimpa nilai kumulatif.

### REA-02 — Nilai Kumulatif Dapat Direkonsiliasi

Nilai kumulatif harus dapat ditelusuri terhadap nilai periodik penyusunnya atau aturan agregasi yang terdokumentasi.

Jika rekonsiliasi gagal, submit ditolak atau menghasilkan validation warning sesuai konfigurasi indikator.

### REA-03 — Satker Mengubah Status Editable Saja

Satker dapat mengubah Realization pada status:

- `DRAFT`
- `REVISION_REQUESTED`

Status lain read-only bagi Satker.

### REA-04 — Penyebab Deviasi Wajib Berdasarkan Threshold

Jika Severity memenuhi konfigurasi wajib penjelasan, `cause` harus diisi sebelum submit/resubmit. `followUpPlan` dapat diwajibkan untuk `CRITICAL` sesuai konfigurasi deployment.

**Error:** `DEVIATION_EXPLANATION_REQUIRED`

### REA-05 — Optimistic Concurrency

Update mutable harus menyertakan version yang dibaca client. Version berbeda menghasilkan `CONCURRENCY_CONFLICT`; server tidak menimpa perubahan lain secara otomatis.

---

## 13. Perhitungan Deviasi

### CAL-01 — Formula Deviasi

```text
Deviation = Actual - Target
```

### CAL-02 — Formula Persentase Deviasi

Jika `Target != 0`:

```text
Deviation % = ((Actual - Target) / ABS(Target)) × 100%
```

Jika `Target = 0`:

- Deviation absolut tetap dihitung.
- Deviation Percentage adalah `null/N/A`.
- `N/A` tidak dianggap nol.

### CAL-03 — Severity Menggunakan Performance Gap

Deviation dasar selalu `Actual - Target`. Severity mempertimbangkan Performance Direction melalui Performance Gap.

Default threshold:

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

Threshold severity dibuat atau diubah oleh role `PIMPINAN` sesuai Organization
Scope dan specificity yang berlaku. Perubahan mempunyai rentang efektif, diaudit,
dan tidak menghitung ulang Calculation Snapshot atau Report Snapshot historis.
Admin tidak memiliki permission untuk mengubah threshold.

### CAL-04 — Backend Menghitung Nilai Resmi

Client tidak mengirim nilai resmi Deviation, Deviation Percentage, Performance Gap, atau Severity. Backend menghitung dan menyimpan/mengembalikan hasil resmi.

---

## 14. Workflow

### WFL-01 — Hanya Transisi yang Didefinisikan

Allowed transition:

| From | Action | To | Role |
|---|---|---|---|
| Draft | Submit | Submitted | Satker |
| Submitted | Start Review | In Review | Pimpinan |
| In Review | Request Revision | Revision Requested | Pimpinan |
| Revision Requested | Resubmit | Resubmitted | Satker |
| Resubmitted | Start Review | In Review | Pimpinan |
| In Review | Verify | Verified | Pimpinan |
| Verified | Re-open | Revision Requested | Pimpinan/Admin berizin |

Transisi lain ditolak dengan `WORKFLOW_TRANSITION_NOT_ALLOWED`.

### WFL-02 — Workflow Menggunakan Action Command

Status tidak dapat diubah melalui generic update. Gunakan command/action khusus seperti `/submit`, `/verify`, atau `/reopen`.

### WFL-03 — Submitted dan In Review Read-only bagi Satker

Setelah submit/resubmit, Satker tidak dapat mengubah Realization sampai Pimpinan meminta revision.

### WFL-04 — Request Revision Memerlukan Alasan

Pimpinan wajib menyertakan reason. Reason ditampilkan kepada Satker dan dicatat dalam Workflow Event/Audit Event.

### WFL-05 — Verified adalah Final dan Resmi

`VERIFIED` berarti Pimpinan telah memeriksa, menerima, dan menetapkan data sebagai data resmi.

Akibatnya:

- Submission read-only.
- Dapat masuk Official Report.
- Dihitung pada kelengkapan resmi.
- Koreksi memerlukan re-open.

### WFL-06 — Re-open Mempertahankan Revision Lama

Re-open `VERIFIED`:

- Memerlukan role/capability dan Organization Scope.
- Memerlukan reason.
- Memerlukan Period `OPEN`; jika `CLOSED`, Admin membuka periode terlebih dahulu.
- Membuat Realization Revision baru.
- Mengubah workflow aktif menjadi `REVISION_REQUESTED`.
- Tidak mengubah revision resmi dan Report Snapshot lama.

---

## 15. Kelengkapan Laporan

### CMP-01 — Denominator Kelengkapan

Denominator adalah Monitoring Item yang:

- Aktif.
- Wajib dilaporkan.
- Berada pada Fiscal Year, Period, dan Organization filter yang sama.
- Memiliki Target baseline.
- Menggunakan dimension aktif.

### CMP-02 — Kelengkapan Pengisian

```text
Item dengan seluruh field wajib lengkap
────────────────────────────────────── × 100%
Total Monitoring Item wajib
```

### CMP-03 — Kelengkapan Submission

Item dianggap pernah disubmit jika status/revision history menunjukkan proses submission. Status aktif yang dihitung minimal:

- `SUBMITTED`
- `IN_REVIEW`
- `REVISION_REQUESTED`
- `RESUBMITTED`
- `VERIFIED`

```text
Item yang sudah pernah disubmit
────────────────────────────── × 100%
Total Monitoring Item wajib
```

### CMP-04 — Kelengkapan Resmi

```text
Monitoring Item berstatus VERIFIED
────────────────────────────────── × 100%
Total Monitoring Item wajib
```

Jika denominator nol, API mengembalikan persentase `null` atau kebijakan eksplisit; tidak boleh membagi dengan nol.

---

## 16. Dashboard

### DSH-01 — Filter Context Konsisten

Target, Actual, Deviation, Severity, Budget, dan Completeness pada satu widget harus menggunakan Fiscal Year, Period, Organization, Dimension, dan Value Type yang konsisten.

### DSH-02 — Scope Diterapkan sebelum Agregasi

Backend memfilter Organization Scope sebelum menghitung agregat. Cache tidak boleh membocorkan hasil scope user lain.

### DSH-03 — Periodik dan Kumulatif Tidak Dicampur

Dashboard wajib menampilkan mode Periodik/Kumulatif secara jelas dan tidak menggabungkan dua tipe nilai dalam satu KPI.

---

## 17. Laporan

### RPT-01 — Preview Operasional

Preview dapat menyertakan data non-resmi jika status setiap data atau disclaimer ditampilkan jelas.

### RPT-02 — Official Report Verified-only

Official Report hanya berasal dari Realization Revision berstatus `VERIFIED`.

### RPT-03 — Official Report Menggunakan Snapshot

Report Snapshot minimal menyimpan:

- Filter.
- Institution identity/branding reference.
- Fiscal Year dan Period.
- Organization Scope.
- Realization Revision ID.
- Budget Version ID.
- Generated by/at.
- Template version.
- Checksum file.

Re-open tidak mengubah report lama.

### RPT-04 — Export Diaudit

Official export wajib menghasilkan Audit Event. Preview export DAPAT diaudit sesuai konfigurasi.

---

## 18. Import

### IMP-01 — Import Dua Fase

Import mengikuti:

```text
Upload → Validation → Preview → Confirm → Commit → Result
```

Upload tidak langsung mengubah master data.

### IMP-02 — Import Mematuhi Aturan Domain

Import tidak dapat melewati uniqueness, hierarchy, scope, versioning, atau audit. Baris error menyebut row, field, problem, dan expected correction.

### IMP-03 — Import Tidak Mengubah Workflow Resmi

Import master data tidak boleh:

- Membuat Submission langsung `VERIFIED`.
- Mengubah Audit Event.
- Menimpa Budget Version.
- Menimpa Realization Revision resmi.

---

## 19. Audit

### AUD-01 — Audit Append-only

Audit Event hanya ditambahkan. API aplikasi tidak menyediakan update/delete Audit Event.

### AUD-02 — Mutation Kritis dan Audit Satu Transaksi

Jika Audit Event diwajibkan, perubahan domain dan audit dilakukan dalam transaction yang sama sejauh memungkinkan. Kegagalan audit membatalkan mutation.

### AUD-03 — Sensitive Data Disensor

Password, session ID, reset token, CSRF token, dan secret tidak boleh masuk previous/new value atau log.

### AUD-04 — Retention

Default retention Audit Event tanpa batas selama deployment aktif. Archival tidak boleh mengubah urutan, nilai, atau kemampuan penelusuran.

---

## 20. Error Mapping

| Kondisi | Error Code | HTTP |
|---|---|---:|
| Belum login | `AUTHENTICATION_REQUIRED` | 401 |
| Role tidak berhak | `AUTHORIZATION_DENIED` | 403 |
| Di luar Organization Scope | `ORGANIZATION_SCOPE_DENIED` | 403/404 |
| Resource tidak ditemukan | `RESOURCE_NOT_FOUND` | 404 |
| Duplikat business key | `DUPLICATE_RESOURCE` | 409 |
| Version client tertinggal | `CONCURRENCY_CONFLICT` | 409 |
| Period tidak Open | `PERIOD_NOT_OPEN` | 409/422 |
| Transisi tidak sah | `WORKFLOW_TRANSITION_NOT_ALLOWED` | 409 |
| Verified diedit tanpa re-open | `SUBMISSION_ALREADY_VERIFIED` | 409 |
| Target tidak ada | `TARGET_NOT_FOUND` | 422 |
| Validasi domain gagal | `VALIDATION_FAILED` | 422 |

---

## 21. Test Minimum per Rule Group

| Area | Minimum Test |
|---|---|
| Organization | Cycle prevention dan cross-scope denial. |
| Role | Hanya tiga enum dan capability matrix. |
| Period | Closed menolak seluruh mutation pelaporan. |
| Indicator | Aggregation dan direction validation. |
| Target | Periodic/cumulative terpisah dan target required. |
| Budget | Revision baru tidak mengubah versi lama. |
| Calculation | Target nol, negative value, rounding, direction. |
| Workflow | Semua allowed dan forbidden transition. |
| Re-open | Revision baru, reason, audit, report lama tetap. |
| Completeness | Denominator, tiap kategori, denominator nol. |
| Report | Official hanya Verified dan snapshot immutable. |
| Audit | Append-only dan sensitive-field redaction. |

---

## 22. Perubahan Aturan

Perubahan Business Rule wajib:

1. Memiliki alasan dan dampak.
2. Memperbarui PRD/Design Decision jika mengubah perilaku produk.
3. Memperbarui Workflow/RBAC/Database/API jika terdampak.
4. Menambahkan migration bila schema berubah.
5. Menambahkan atau memperbarui automated test.
6. Tidak mengubah data historis tanpa strategi migrasi dan audit.
