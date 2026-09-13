# IMPLEMENTATION PLAN — FRONTEND-FIRST BASELINE E-MONEV

**Product:** Baseline Web E-Monev  
**Architecture:** Next.js + Go Modular Monolith + PostgreSQL  
**Delivery Strategy:** Frontend Preview First, Backend and Database After Approval  
**Version:** 2.0
**Last Updated:** 2 September 2026
**Status:** Baseline Delivery Plan  

---

## 1. Tujuan

Dokumen ini mengatur pembangunan E-monev dengan pendekatan frontend-first. Seluruh
alur utama dibuat lebih dahulu sebagai preview interaktif menggunakan mock data yang
sesuai OpenAPI. Backend dan database baru dimulai setelah UI/UX mendapat persetujuan.

Frontend preview bukan prototype sekali pakai. Struktur feature, type, validation,
permission, dan API abstraction harus dapat dipakai kembali saat integrasi Go API.

---

## 2. Delivery Principles

1. Phase 0 sudah selesai dan tidak dikerjakan ulang.
2. Frontend preview harus mencakup alur pengguna, bukan hanya halaman statis.
3. `api/openapi.yaml` tetap menjadi kontrak bentuk request dan response.
4. Mock data tidak boleh menciptakan field atau status yang bertentangan dengan PRD.
5. UI tidak mengimplementasikan business rule sebagai sumber kebenaran final.
6. Permission UI mengikuti RBAC, tetapi backend tetap wajib mengotorisasi ulang.
7. Mock adapter dan HTTP adapter memakai interface feature yang sama.
8. Frontend local memakai mock auth adapter dengan pengalaman production-like;
   role switcher tidak boleh tampil di application shell atau halaman terproteksi.
9. Semua state penting dapat dipreview: loading, empty, error, forbidden, validation
   error, success, dan read-only.
10. Backend dan database tidak dimulai sebelum Frontend Preview Approval Gate lulus,
    termasuk remediation dua dimensi yang menjadi bagian dari Phase 6.
11. Perubahan kontrak yang ditemukan saat desain diperbarui di OpenAPI dan dokumen
    terkait sebelum digunakan oleh mock.
12. History/version tidak di-overwrite dan workflow hanya melalui explicit command.

---

## 3. Sources of Truth

Agent wajib membaca dokumen yang relevan sebelum implementasi:

```text
AGENTS.md
docs/PRD.md
docs/GLOSSARY.md
docs/BUSINESS_RULES.md
docs/WORKFLOW.md
docs/RBAC.md
docs/ARCHITECTURE.md
docs/DATABASE_DESIGN.md
docs/API_GUIDELINES.md
docs/DEVELOPMENT.md
docs/UI_UX_GUIDELINES.md
api/openapi.yaml
design-system/e-monev/MASTER.md
```

Untuk pekerjaan UI/UX, agent juga wajib menggunakan:

```text
.opencode/skills/ui-ux-pro-max/SKILL.md
```

Frontend berada di `apps/frontend`. Backend berada di `apps/backend`.

---

## 4. Target Frontend Architecture

```text
Page / Component
       ↓
Feature Hook / Use Case
       ↓
Repository or Service Interface
       ↓
┌───────────────────┬───────────────────┐
│ Mock Adapter      │ HTTP API Adapter  │
│ Preview phases    │ Integration phase │
└───────────────────┴───────────────────┘
       ↓                       ↓
Fixtures + Mock State       Go REST API
```

Aturan:

- Component tidak mengimpor fixture secara langsung.
- Component tidak memanggil `fetch` secara langsung.
- Mock dan HTTP adapter mengembalikan typed model yang sama.
- Error mock menggunakan error envelope dari OpenAPI.
- Mock mutation memperbarui state preview agar workflow dapat diuji end-to-end.
- Pergantian adapter dilakukan melalui configuration/dependency injection, bukan
  perubahan pada setiap halaman.

---

## 5. Phase Overview

| Phase | Nama | Status Awal | Hasil Utama |
|---:|---|---|---|
| 0 | Baseline Acceptance | **COMPLETED** | Dokumen disetujui sebagai source of truth |
| 1 | Frontend Foundation | **COMPLETED** | Next.js berjalan dengan design system, route states, dan adapter boundary |
| 2 | Shared UX and Mock Domain | **COMPLETED** | Auth simulation, deterministic fixtures, shell, policy, dan shared states |
| 3 | Satker Frontend | **COMPLETED** | Alur monitoring, draft, submit, revision, resubmit, dan read-only Satker |
| 4 | Pimpinan Frontend | **COMPLETED** | Review, revision, verify, reopen, dashboard dan drill-down Pimpinan |
| 5 | Admin and Reporting Frontend | **COMPLETED** | Master data, konfigurasi, laporan, audit preview |
| 6 | Frontend Preview Approval | **IN REVIEW** | Review dan penyelarasan dimensi Kinerja/Keuangan sebelum approval |
| 7 | Backend and Database Foundation | BLOCKED BY PHASE 6 | Go, PostgreSQL, migration, platform service |
| 8 | Core API and Frontend Integration | PENDING | Auth, RBAC, Admin, Planning memakai API nyata |
| 9 | Workflow, Dashboard, Report Integration | PENDING | Seluruh fitur utama terhubung end-to-end |
| 10 | Hardening and Release | PENDING | Security, accessibility, performance, UAT, release |

---

## 6. Phase 0 — Baseline Acceptance

**Status:** `COMPLETED`  
**Completed:** 29 Agustus 2026  
**Execution policy:** Tidak dikerjakan ulang.

### Accepted Baseline

- PRD, glossary, business rules, dan workflow enam status tersedia.
- RBAC tiga role dan Organization Scope tersedia.
- Arsitektur, database design, dan OpenAPI tersedia.
- Development guide tersedia.
- UI/UX guidelines dan master design system tersedia.
- Root `AGENTS.md` mengatur source of truth dan penggunaan skill.

Dokumen tambahan dibuat just-in-time pada phase yang memerlukannya dan tidak menjadi
blocker untuk memulai frontend.

---

## 7. Phase 1 — Frontend Foundation

**Status:** `COMPLETED`  
**Completed:** 30 Agustus 2026

### Objective

Menghasilkan aplikasi Next.js yang dapat dijalankan dan menjadi fondasi preview.
Phase ini tidak memerlukan backend, PostgreSQL, MinIO, atau Redis.

### Tasks

- Scaffold Next.js TypeScript pada `apps/frontend`.
- Aktifkan TypeScript strict, lint, format, test, dan production build.
- Pin Node.js dan package manager version.
- Terapkan Inter melalui `next/font/google` pada root layout.
- Implement semantic tokens dari `design-system/e-monev/MASTER.md`.
- Buat route group untuk auth, Satker, Pimpinan, dan Admin.
- Buat application shell: sidebar, top bar, breadcrumb, content area.
- Buat navigation configuration yang dapat difilter berdasarkan role/permission.
- Buat typed API boundary dan configuration `mock` versus `http`.
- Siapkan mock handler/adapter tanpa mengakses fixture dari component.
- Buat global error boundary, not-found, loading shell, dan forbidden page.
- Buat root commands untuk dev, lint, typecheck, test, dan build.

### Tests

- Lint dan typecheck.
- Unit test configuration serta adapter selection.
- Application shell render test.
- Navigation permission test.
- Production build tanpa backend berjalan.

### Exit Criteria

- Frontend berjalan dengan satu documented command.
- Inter dan design tokens diterapkan global.
- Preview tidak membutuhkan backend atau database.
- Mock dapat diganti HTTP adapter tanpa mengubah component.
- Route shell responsif pada 375px, 768px, 1024px, dan 1440px.

---

## 8. Phase 2 — Shared UX and Mock Domain

**Status:** `COMPLETED`  
**Completed:** 30 Agustus 2026

Catatan keputusan Phase 6: fondasi mock identity Phase 2 tetap dipakai, tetapi role
switcher yang terlihat reviewer akan dihapus dan diganti production-like login. Status
Phase 2 tidak menyatakan refinement auth/shell tersebut sudah selesai.

### Objective

Menyediakan komponen, fixture, dan perilaku mock bersama untuk seluruh role.

### Tasks

#### Mock Identity

- Buat user demo `SATKER`, `PIMPINAN`, dan `ADMIN`.
- Sediakan role/scope switcher untuk test harness awal selama pembangunan Phase 2–5.
- Simulasikan login, logout, session expiry, forbidden, dan unauthorized.
- Pastikan test harness tidak menjadi bagian dari reviewer UI setelah refinement Phase 6.

#### Domain Fixtures

- Institution tunggal dan hierarchy Organization.
- Fiscal Year serta Period `OPEN` dan `CLOSED`.
- Program, Kegiatan, Subkegiatan, Indicator, Unit, dan Funding Source.
- Annual Target serta Periodic/Cumulative Target.
- Budget Version history.
- Monitoring Item, Realization, Evidence, Submission Revision, dan Audit Event.
- Dataset untuk keenam status workflow.
- Dataset lengkap, tidak lengkap, deviasi rendah/sedang/tinggi, empty, dan error.

Semua fixture harus anonim, deterministik, dan mengikuti schema OpenAPI.

#### Shared Components

- Page header, breadcrumb, contextual filter, dan action bar.
- Button, input, select, textarea, currency/numeric field, dan file uploader.
- Data table, pagination, sort, filter, search, dan column visibility.
- Status badge, severity badge, KPI card, completeness card, dan deviation card.
- Dialog, drawer, toast, inline alert, skeleton, empty state, dan error state.
- Chart wrapper dengan title, unit, legend, tooltip, serta alternative summary/table.
- Audit timeline dan revision history.

### Tests

- Fixture-schema validation terhadap generated OpenAPI types.
- Component interaction dan keyboard test.
- Contrast/focus smoke check.
- Mock state isolation antar test/story.
- Responsive visual check komponen utama.

### Exit Criteria

- Semua state UI dapat dipanggil secara deterministik.
- Tidak ada component yang tergantung langsung pada fixture.
- Role dan Organization Scope memengaruhi navigation serta dataset.
- Shared component memenuhi UI/UX guidelines.

---

## 9. Phase 3 — Satker Frontend

**Status:** `COMPLETED`  
**Completed:** 30 Agustus 2026

### Objective

Membuat perjalanan Satker dari dashboard sampai submission dan revision selesai
sepenuhnya menggunakan mock adapter.

### Screens and Flows

- Dashboard Satker.
- Monitoring Saya sebagai worklist terpadu untuk pemantauan, filter Organization,
  Fiscal Year, Period, status, serta input realisasi, Draft, Submit, dan Resubmit.
- CTA Isi realisasi membuka worklist terfilter, bukan Monitoring Item yang
  di-hardcode. Worklist menampilkan Program, Kegiatan, dan Indikator, lalu hanya
  menawarkan item `DRAFT`/`REVISION_REQUESTED` pada Period `OPEN`.
- Navigasi kembali dari form realisasi mempertahankan konteks worklist item yang
  dapat diisi pada Monitoring Saya.
- Riwayat Submission lintas Monitoring Item dengan filter Periode dan status.
- Laporan operasional Satker yang terkunci pada Organization Scope sendiri.
- Detail Monitoring Item: target, budget version, actual, deviation, dan severity.
- Create/edit Realization Draft.
- Periodic dan Cumulative value entry.
- Evidence upload preview dan remove.
- Completeness checklist sebelum submit.
- Submit `DRAFT → SUBMITTED`.
- View read-only ketika sedang direview.
- View revision reason.
- Edit revision dan `REVISION_REQUESTED → RESUBMITTED`.
- View `VERIFIED` read-only dan revision history.
- State Period `CLOSED`.

### Required Preview Scenarios

- Draft belum lengkap.
- Draft lengkap dan siap submit.
- Target tidak ditemukan.
- Nilai cumulative tidak valid.
- Evidence gagal upload.
- Submission sedang direview.
- Revision requested dengan alasan.
- Verified read-only.
- Empty monitoring list dan API-style error.

### Tests

- Route and permission tests untuk Satker.
- Form validation dan completeness tests.
- Mock workflow transition tests.
- Currency, percentage, decimal, dan period formatting tests.
- Keyboard and responsive flow tests.

### Exit Criteria

- Satker dapat menyelesaikan seluruh happy path dan error path pada preview.
- UI tidak menawarkan transisi yang dilarang.
- Data tetap konsisten setelah mock mutation dan navigation.
- Tidak ada dependency backend/database.

---

## 10. Phase 4 — Pimpinan Frontend

**Status:** `COMPLETED`  
**Completed:** 30 Agustus 2026  

Implementasi preview tersedia pada `/pimpinan`, `/pimpinan/review`, dan
`/pimpinan/organizations`. Seluruh mutation memakai repository/policy yang sama,
persisten pada local storage preview, dan menyediakan HTTP adapter boundary untuk
phase integrasi.

### Objective

Membuat alur monitoring, review, revision, verification, dan executive view untuk
Pimpinan.

### Screens and Flows

- Dashboard Pimpinan lintas Organization Scope.
- Pengelolaan Target Annual/Period, Budget Version, dan Severity Threshold dalam scope Pimpinan.
- KPI kinerja, anggaran, kelengkapan, keterlambatan, dan severity.
- Drill-down Institution → Organization → Program/Kegiatan → Monitoring Item.
- Review queue untuk `SUBMITTED` dan `RESUBMITTED`.
- Start review menjadi `IN_REVIEW`.
- Comparison Target, Actual, deviation, budget, narrative, dan evidence.
- Request revision dengan reason wajib.
- Verify dengan confirmation.
- Detail `VERIFIED` dan official-data marker.
- Reopen dengan permission dan reason wajib.
- Revision serta workflow timeline.

### Required Preview Scenarios

- Queue kosong dan queue padat.
- Submission lengkap/tidak lengkap.
- Positive dan negative deviation sesuai performance direction.
- Evidence unavailable.
- Concurrent/stale-action style error.
- Reopen tidak berizin.
- Period closed.

### Tests

- Role, permission, dan Organization Scope visibility.
- Semua allowed/forbidden workflow transitions.
- Confirmation dan required-reason validation.
- Dashboard filter serta drill-down consistency.
- Chart accessible summary dan keyboard flow.

### Exit Criteria

- Pimpinan dapat menjalankan review sampai `VERIFIED` pada preview.
- Reopen menghasilkan mock revision baru dan mempertahankan history.
- Dashboard dan detail memakai data mock yang konsisten.
- Official data hanya berasal dari `VERIFIED`.

---

## 11. Phase 5 — Admin and Reporting Frontend

**Status:** `COMPLETED`  
**Completed:** 30 Agustus 2026  

Implementasi preview tersedia pada `/admin` beserta seluruh subroute konfigurasi dan
`/reports`. Mutation Admin memakai repository/policy preview dengan audit append-only,
sedangkan laporan resmi membuat snapshot hanya dari sumber berstatus `VERIFIED`.
Route `/reports` memakai modul bersama dengan laporan konsolidasi untuk seluruh role.
Filter hanya Organization dan Periode; dataset, effective scope, mode resmi, judul,
dan riwayat job disesuaikan terhadap role serta capability aktif.

### Objective

Menyelesaikan preview operasional Admin serta bentuk laporan dan audit sebelum
backend dirancang secara detail.

### Admin Screens

- Institution profile dan branding terbatas.
- Organization tree dan active/inactive state.
- User dan role management: scope OPD dipilih hanya untuk Satker, sedangkan Pimpinan
  dan Admin otomatis memakai scope Institution deployment.
- Fiscal Year dan Period management.
- Program, Kegiatan, Subkegiatan, Indicator, Unit, serta Funding Source.
- Master Data memakai alur `Pilih OPD → Program → Kegiatan → Subkegiatan →
  Indikator`; daftar dan form hierarkis terkunci sebelum OPD dipilih. Satuan dan
  Sumber Dana tetap global.
- Import upload, validation preview, error rows, dan confirmation.
- Audit log dengan filter dan detail event.

### Reporting Screens

- Report filter dan preview.
- Official eligibility indicator.
- Snapshot metadata.
- Download history/status untuk PDF dan spreadsheet.
- Empty, generation pending, failed, dan ready state.

### Tests

- Admin-only route and action tests.
- Master-data validation state tests.
- Tree, conditional Satker scope, automatic Institution scope, version history, dan
  import preview tests.
- Official report eligibility based on `VERIFIED`.
- Responsive table/form tests.

### Exit Criteria

- Seluruh menu baseline dapat dipreview sesuai role.
- Admin UI tidak menampilkan workflow authority yang tidak dimiliki.
- Admin tidak memperoleh mutation Target, Budget, atau Severity Threshold.
- Reporting flow cukup jelas untuk menetapkan kebutuhan API/backend.

---

## 12. Phase 6 — Frontend Preview Approval Gate

**Implementation status:** `IN PRODUCT OWNER REVIEW`
**Implemented:** 30 Agustus 2026  
**Approval status:** `PENDING` — Review menemukan kebutuhan penyelarasan dimension
Performance dan Financial. Phase 7 tetap blocked sampai remediation Phase 6 selesai
dan product owner memberi approval eksplisit. Bukti review dan keputusan dicatat di
`docs/PHASE_6_REVIEW.md`, `docs/PHASE_6_UI_ISSUES.md`, dan
`docs/PHASE_6_APPROVAL.md`.

### Objective

Memvalidasi UI/UX, alur bisnis, serta kecukupan kontrak sebelum memulai backend dan
database.

### Review Participants

- Product owner.
- Perwakilan Satker.
- Perwakilan Pimpinan.
- Admin aplikasi.
- Engineering representative.

### Review Scope

- Navigation dan informasi untuk masing-masing role.
- Terminologi pemerintahan dan bahasa antarmuka.
- Completeness, deviation, workflow, revision, dan Verified behavior.
- Master data dan period management.
- Dashboard, chart, filter, dan drill-down.
- Report preview dan audit presentation.
- Desktop, tablet, dan mobile behavior.
- Loading, empty, error, forbidden, validation, dan read-only state.

### Production-like Authentication and Shell Baseline

Sebelum approval, frontend wajib menggunakan alur berikut meskipun identity masih
berasal dari mock adapter:

```text
GET /
→ anonymous: /login
→ SATKER: /satker
→ PIMPINAN: /pimpinan
→ ADMIN: /admin
```

- `/login` menampilkan username/email, password, Login, Lupa Password, dan helpdesk.
- Akun mock menentukan satu role utama; tidak ada dropdown role pada login maupun header.
- Dashboard Satker berada di `/satker`; dashboard Pimpinan di `/pimpinan`; dashboard
  Admin di `/admin`.
- Route Satker lain tetap `/monitoring`, `/submissions`, dan `/reports` sesuai scope.
- Application shell mempunyai fondasi bersama untuk sidebar, top bar, mobile drawer,
  organization scope, periode, notifikasi, menu akun, dan Logout.
- Dashboard hanya merender page content dan tidak membuat header/sidebar sendiri.
- Logout membersihkan session mock dan mengarahkan ke `/login`; ganti role harus melalui
  logout dan login ulang.
- Anonymous ke protected route diarahkan ke `/login`; cross-role access menghasilkan
  Forbidden. Route guard frontend adalah UX guard, bukan pengganti authorization backend.
- Session mock boleh dipersist untuk reload selama local development, tetapi tidak boleh
  memakai nama atau perilaku yang mengesankan secure server session.

Mock repository/data adapter tetap dipertahankan. Yang dihapus dari UI adalah role
simulator dan mode preview yang terlihat pengguna, bukan kemampuan isolated test.

### Required Artifacts

- Preview yang dapat dijalankan atau diakses reviewer.
- Daftar route dan skenario per role.
- Known limitations mock.
- UI issue log dengan severity dan keputusan.
- Daftar perubahan OpenAPI yang ditemukan selama preview.
- Approval record: approved, approved with follow-up, atau rejected.

### Change Rules

- Perubahan visual kecil diselesaikan sebelum approval.
- Perubahan field memperbarui OpenAPI dan fixture.
- Perubahan role/workflow memperbarui PRD, business rules, RBAC, workflow, database
  design, dan OpenAPI sebelum approval.
- Backend tidak boleh dibangun berdasarkan kontrak yang belum disetujui.

### Exit Criteria

- Alur Satker, Pimpinan, dan Admin disetujui.
- `/`, login, logout, session expiry, role landing, dan cross-role guard mengikuti
  production-like authentication baseline.
- Seluruh dashboard dan halaman dalam role yang sama memakai application shell konsisten.
- Tidak ada issue UI/UX severity critical/high yang terbuka.
- OpenAPI dan mock model kembali konsisten.
- Penyelarasan Kinerja dan Keuangan dalam Phase 6 selesai dan telah divalidasi.
- Responsive dan accessibility baseline lulus.
- Product owner memberikan approval eksplisit untuk memulai backend/database.

Jika exit criteria belum terpenuhi, pekerjaan kembali ke Phase 2–5 sesuai area
perubahan. Phase 7 tetap berstatus blocked.

---

### Remediation Wajib Phase 6 — Alignment Dua Dimensi

**Status:** `IN PROGRESS`

Remediation ini merupakan bagian dari Phase 6 dan bukan phase terpisah. Phase 6
tidak dapat memperoleh approval final sebelum seluruh exit criteria di bawah selesai.

### Objective

Menyelaraskan model preview dan seluruh UI yang relevan dengan dua dimension resmi:

```text
PERFORMANCE — capaian hasil/indikator kinerja
FINANCIAL   — target penyerapan dan realisasi anggaran
```

Setiap dimension aktif mempunyai Target, Actual, Value Type, Deviation,
Performance Gap, dan Severity sendiri. UI tidak boleh menilai Financial hanya dari
pagu tahunan tanpa target penyerapan atau menampilkan severity gabungan tanpa aturan
bisnis eksplisit.

### Contract and Domain Alignment

- Ganti model frontend flat `target`, `actual`, dan `severity` sebagai sumber utama
  dengan koleksi typed `values[]` dan `calculations[]` yang mengikuti
  `ActualValue` serta `Calculation` pada OpenAPI.
- Pertahankan adapter compatibility sementara hanya pada boundary; component baru
  membaca calculation berdasarkan `dimension` dan `valueType`.
- Monitoring Item menentukan dimension yang aktif. `PERFORMANCE` atau `FINANCIAL`
  yang tidak aktif tidak menghasilkan field kosong, angka nol semu, atau severity.
- Target Financial untuk penilaian severity adalah target penyerapan pada periode
  yang sama, bukan otomatis total pagu tahunan.
- Pagu dan Budget Version tetap terpisah dari Target/Actual Financial.
- Lengkapi frontend Planning Pimpinan dengan penetapan pagu awal melalui dependent
  selection `OPD → Program → Kegiatan → Subkegiatan opsional`, Tahun Anggaran,
  Sumber Dana, nominal, tanggal berlaku, dan alasan. Submit membuat Budget Version 1,
  menolak logical identity duplikat, serta mencatat `BUDGET_CREATED`; perubahan
  setelahnya tetap melalui Budget Revision append-only.
- Gunakan signed Performance Gap sesuai baseline dokumen: `ON_TRACK >= 0`,
  `WARNING >= -10 dan < 0`, serta `CRITICAL < -10`, kecuali terdapat override efektif.
- Terapkan precedence threshold `Indicator override → Dimension override →
  Deployment default`, termasuk version, effective date, dan Organization Scope.
- Mock calculation boleh menghitung nilai preview untuk interaksi, tetapi backend
  tetap menjadi sumber nilai resmi pada Phase 8–9.
- Jangan membuat severity keseluruhan lintas dimension. Jika product owner kemudian
  memerlukannya, aturan agregasi harus ditambahkan ke PRD, Business Rules,
  Database Design, dan OpenAPI terlebih dahulu.

### Immediate Truthfulness Fixes

Sebelum fixture dua dimension selesai, lakukan perubahan berikut agar UI tidak
menyatakan kemampuan yang belum tersedia:

- `Target`, `Actual/Realisasi`, `Deviasi`, dan `Severity` yang berasal dari indikator
  saat ini diberi konteks **Kinerja**.
- Semua label hasil target/actual Performance menggunakan istilah Kinerja secara
  konsisten.
- Persentase hasil `budgetRealization / budget` diberi label
  `Realisasi terhadap pagu`, bukan severity atau capaian Financial terhadap target.
- Konfigurasi threshold Performance dan Financial tidak boleh memberi kesan sudah
  memengaruhi kalkulasi sebelum adapter perhitungannya benar-benar terhubung.

### Satker Scope

#### Dashboard

- Ubah KPI, tren, tabel, dan major-deviation copy agar menyebut Kinerja secara jelas.
- KPI Performance diberi label Kinerja pada seluruh halaman.
- Financial hanya menampilkan realisasi terhadap pagu sampai target penyerapan tersedia.
- `IMPLEMENTED`: Grafik tren memisahkan Kinerja dan Keuangan, menyediakan filter
  Program, menampilkan Target/Realisasi kumulatif, serta menjelaskan metode agregasi
  untuk mode seluruh Program.

#### Monitoring Saya dan Detail Monitoring Item

- Label Target/Actual/Deviation/Severity saat ini sebagai Kinerja.
- Tampilkan ringkasan per dimension secara kondisional tanpa mencampur periodik dan
  kumulatif.
- `IMPLEMENTED`: Detail Satker menampilkan Pagu, Target Financial kumulatif,
  Realisasi Financial kumulatif, persentase terhadap Pagu, Deviation, Performance
  Gap, Severity, dan metadata threshold secara terpisah dari ringkasan Kinerja.
- Pertahankan status workflow dan completeness terpisah dari severity calculation.

#### Isi Realisasi

- Kelompokkan form menjadi Capaian Kinerja, Realisasi Keuangan jika aktif,
  Narasi/Evaluasi, Evidence, dan Completeness.
- Performance dan Financial mendukung nilai periodik serta kumulatif sesuai target.
- Financial menampilkan pagu aktif, target penyerapan periode, actual keuangan, dan
  persentase terhadap pagu sebagai informasi tambahan.
- Cause dan Follow-up mengikuti severity dimension yang memicu kewajiban; UI harus
  menyebut dimension pemicunya jika lebih dari satu.

#### Riwayat Submission

- Tidak memerlukan kolom dimension baru pada daftar karena fokusnya workflow.
- Detail/timeline tetap dapat menautkan revision ke calculation snapshot terkait.

### Pimpinan Scope

#### Dashboard dan Monitoring OPD

- Gunakan label `Indeks capaian kinerja` untuk calculation Performance.
- Setelah dataset tersedia, tampilkan Kinerja dan Keuangan dari calculation
  masing-masing dengan unit serta mode periodik/kumulatif yang jelas.
- Major deviation menyebut dimension sumber, misalnya `Critical · Financial`.
- Jangan merata-ratakan indikator berbeda tanpa Aggregation Method eksplisit.

#### Organization Detail dan Antrean Review

- Label Target/Actual/Deviation/Severity existing sebagai Kinerja.
- Tampilkan nilai serta severity per Kegiatan dan per dimension, bukan agregasi
  severity pada header Program.
- Sediakan filter atau progressive disclosure jika seluruh dimension membuat tabel
  terlalu lebar pada desktop/mobile.

#### Review Detail

- Pimpinan dapat membandingkan Kinerja dan Keuangan sebelum meminta revisi
  atau melakukan Verify.
- Setiap dimension menampilkan Target, Actual periodik/kumulatif, Deviation,
  Performance Direction, Performance Gap, Severity, dan threshold version/effective
  date yang digunakan.
- Verification tetap mengikuti completeness dan workflow; severity sendiri tidak
  otomatis menolak Verify tanpa business rule tambahan.
- `IMPLEMENTED`: Panel perbandingan Financial pada Review Detail menggunakan Target
  penyerapan periode, bukan Pagu sebagai target, serta menampilkan missing-target
  state tanpa nilai nol semu.

#### Target, Anggaran, dan Threshold

- Kelompokkan Target berdasarkan dimension dan horizon Annual/Period.
- Bedakan Target Financial periodik dari Pagu/Budget Version.
- Pimpinan dapat membuat Target Performance dan Financial melalui
  pemilihan OPD, Kegiatan, Dimension, Indicator, Tahun, dan Target Horizon. Target
  Period mewajibkan Periode serta Value Type; Target Annual tidak menyimpan
  keduanya. Implementasi preview membuat versi pertama dan Audit Event, mencegah
  duplikasi, menggunakan satuan Indicator, serta menampilkan estimasi nominal
  berdasarkan Pagu aktif khusus Financial.
- Tampilkan status aktif/nonaktif threshold setiap dimension.
- Perubahan threshold preview memengaruhi calculation preview berikutnya, bukan
  snapshot historis.
- Samakan representasi threshold UI dengan signed Performance Gap pada kontrak dan
  hilangkan validasi frontend lama yang hanya menerima magnitude positif.

### Admin Scope

- Ringkasan Admin, Profil Instansi, Organization, User/Role, Tahun/Periode, dan
  struktur Audit tidak memerlukan penambahan KPI dua dimension.
- Master Data Indicator wajib mempunyai Dimension, Unit, Aggregation Method, dan
  Performance Direction; field khusus `TARGET_RANGE` ditampilkan kondisional.
- Impor Indicator memvalidasi kolom dimension, unit, aggregation method, dan
  performance direction serta menampilkan koreksi per baris.
- Admin tetap tidak dapat mengubah Target, Pagu, Actual, atau Severity Threshold.
- Audit menampilkan dimension dan threshold version pada payload perubahan yang
  relevan tanpa membuka mutation baru bagi Admin.

### Reporting Scope for All Roles

- Model sumber laporan menyimpan calculation per dimension, tidak hanya satu target
  dan actual Performance.
- Preview PDF dan Excel memisahkan bagian Kinerja, Realisasi Keuangan,
  Deviasi/Severity, Kelengkapan, dan metadata.
- Sheet/tabel menyebut dimension, value type, unit, target, actual, deviation,
  severity, serta budget version jika relevan.
- Official report mempertahankan calculation dan threshold version yang berlaku saat
  snapshot dibuat dan hanya menggunakan sumber `VERIFIED`.
- Filter tetap Organization dan Periode sesuai keputusan produk; dimension menjadi
  struktur isi laporan, bukan dropdown jenis laporan baru.

### Mock Scenarios

- Monitoring Item Performance-only.
- Monitoring Item Financial-only.
- Monitoring Item dengan kedua dimension aktif.
- Performance On Track tetapi Financial Warning.
- Performance Warning tetapi Financial On Track.
- Financial actual tinggi terhadap pagu tetapi tertinggal dari target penyerapan.
- Dimension tidak aktif dan target dimension tidak tersedia.
- Indicator override mengalahkan Dimension override.
- Perubahan threshold hanya memengaruhi calculation baru, bukan snapshot historis.
- `TARGET_RANGE`, `HIGHER_IS_BETTER`, dan `LOWER_IS_BETTER` pada dimension yang relevan.

### Tests

- OpenAPI generated-type compatibility untuk `values[]` dan `calculations[]`.
- Golden tests Deviation, Deviation Percentage, Performance Gap, serta Severity untuk
  setiap dimension dan Performance Direction.
- Threshold precedence, effective date, version, dan Organization Scope tests.
- Form validation periodik/kumulatif dan conditional dimension tests.
- Completeness serta cause/follow-up tests ketika satu atau beberapa dimension
  berstatus Warning/Critical.
- Dashboard, worklist, detail, review, dan report consistency tests.
- Role visibility dan mutation authority tests untuk Satker, Pimpinan, dan Admin.
- Responsive checks pada 375px, 768px, 1024px, dan 1440px.
- Keyboard, focus, screen-reader label, contrast, dan status-not-by-color checks.
- Lint, typecheck, seluruh unit/component test, dan production build.

### Documentation and Review Artifacts

- Perbarui PRD, Glossary, Business Rules, UI/UX Guidelines, Database Design, dan API
  Guidelines jika audit implementasi menemukan definisi dimension yang belum tegas.
- Perbarui OpenAPI sebelum mock bila diperlukan perubahan schema atau semantics.
- Catat perubahan route/component dan limitation yang masih disengaja pada
  `docs/FRONTEND_PREVIEW.md`.
- Catat temuan dan resolusi pada `docs/PHASE_6_UI_ISSUES.md` serta jalankan ulang
  review checklist Phase 6.

### Exit Criteria

- Tidak ada label dimension di luar Kinerja dan Keuangan.
- Tidak ada severity Financial tanpa target Financial periode yang sebanding.
- Setiap Target, Actual, Deviation, dan Severity yang ditampilkan mempunyai dimension
  serta Value Type yang dapat dikenali pengguna.
- Satker dapat mengisi seluruh dimension aktif dan memahami dimension yang wajib
  diperbaiki sebelum submit/resubmit.
- Pimpinan dapat menilai kedua dimension pada dashboard, drill-down, dan review.
- Admin dapat mengelola metadata Indicator tanpa memperoleh kewenangan Planning.
- Preview PDF/Excel dan snapshot mock konsisten dengan calculation per dimension.
- OpenAPI, generated types, fixture, mock repository, component, dan test kembali
  konsisten.
- Seluruh automated test dan responsive/accessibility checks lulus.
- Product owner menerima hasil remediation untuk melanjutkan approval Phase 6.

---

## 13. Phase 7 — Backend and Database Foundation

**Entry condition:** Phase 6 approved.

### Objective

Membangun Go service, PostgreSQL schema, dan platform dependency berdasarkan UI flow
serta OpenAPI yang sudah divalidasi.

### Tasks

- Inisialisasi Go module pada `apps/backend`.
- Buat `cmd/api`, `cmd/worker`, dan `cmd/migrate`.
- Pin Go version dan pilih database/migration approach.
- Implement config, logging, request ID, recovery, error envelope, dan health endpoint.
- Buat Compose untuk PostgreSQL dan MinIO; Redis tetap optional.
- Implement connection pool, transaction abstraction, migration runner, dan seed.
- Implement schema berdasarkan `docs/DATABASE_DESIGN.md`.
- Terapkan UUID, `timestamptz`, decimal, foreign key, unique/check constraint, dan index.
- Implement append-only audit foundation serta object storage abstraction.
- Siapkan OpenAPI request/response validation atau code generation.

### Tests

- Migration up pada database kosong.
- Constraint dan transaction integration tests.
- Health/readiness tests.
- Seed menghasilkan tiga role dan dataset local minimum.
- OpenAPI validation.

### Exit Criteria

- Backend dan dependency local berjalan dengan documented commands.
- Migration reproducible dan schema sesuai database design.
- Platform error menggunakan standard envelope.
- CI menjalankan backend test/build dan migration check.

---

## 14. Phase 8 — Core API and Frontend Integration

### Objective

Mengganti mock dengan API nyata untuk identity, RBAC, Admin Core, dan Planning.

### Backend Scope

- Session login/logout/current user, CSRF, password policy, rate limit.
- Role dan Organization Scope authorization.
- Institution profile.
- Organization, user, Fiscal Year, dan Period.
- Program, Kegiatan, Subkegiatan, Indicator, Unit, dan Funding Source.
- Target Annual/Period, Budget Version, Severity Threshold, dan Monitoring Item.
- Audit event untuk mutation penting.

### Frontend Integration

- Implement HTTP adapter sesuai feature interfaces.
- Pertahankan mock adapter untuk isolated preview/test.
- Ganti `MockAuthAdapter` dengan `HttpAuthAdapter` dan session server nyata tanpa
  mengubah login UI, role landing, protected route, atau application shell.
- Mapping server validation ke field/error summary.
- Implement loading, retry, unauthorized, forbidden, dan session expiry behavior.

### Tests

- Auth and CSRF integration.
- Role/scope matrix integration.
- Admin CRUD/activation serta Pimpinan planning/version tests.
- Contract tests terhadap OpenAPI.
- Frontend adapter parity: mock dan HTTP memberikan model yang setara.

### Exit Criteria

- Core frontend menggunakan API nyata tanpa rewrite component.
- Server menolak unauthorized/out-of-scope request.
- Master data, Target, dan Budget history persist setelah restart.
- Preview mock tetap dapat digunakan untuk UI regression.

---

## 15. Phase 9 — Workflow, Dashboard, Report Integration

### Objective

Mengintegrasikan seluruh transaction flow, dashboard, report, import, dan audit.

### Backend Scope

- Realization Draft dan Evidence metadata/storage.
- Completeness dan calculation service.
- Enam workflow status dan allowed transition enforcement.
- Revision history, verify, reopen, optimistic concurrency, dan idempotency.
- Dashboard aggregation dengan explicit Indicator Aggregation Method.
- Official Report Snapshot hanya dari `VERIFIED`.
- PDF/spreadsheet generation.
- Import staging, validation, confirmation, dan result detail.
- Audit query/export sesuai permission.

### Frontend Integration

- Satker flow memakai API nyata.
- Pimpinan review/verify/reopen memakai API nyata.
- Dashboard dan drill-down memakai aggregation response nyata.
- Admin import, report, dan audit memakai API nyata.
- Download dan background-job status handling.

### Tests

- Full allowed and forbidden state-transition matrix.
- Period closed behavior.
- Completeness and calculation golden cases.
- Evidence access and object authorization.
- Concurrent mutation and idempotency tests.
- Official report snapshot reproducibility.
- End-to-end journey untuk ketiga role.

### Exit Criteria

- Seluruh approved preview flow berfungsi dengan data persistence nyata.
- Mock dan API behavior tidak memiliki perbedaan domain yang material.
- Official report hanya menggunakan snapshot `VERIFIED`.
- Audit trail lengkap untuk workflow dan administrative mutation.

---

## 16. Phase 10 — Hardening and Release

### Security

- Threat model dan security review.
- Session, cookie, CSRF, CORS, header, upload, dan rate-limit verification.
- Dependency serta secret scan.
- Authorization test untuk setiap protected operation.
- Audit append-only dan retention verification.

### Quality

- Accessibility audit WCAG baseline.
- Browser/responsive regression.
- Performance profiling untuk dashboard dan tabel besar.
- Load test endpoint kritis.
- Backup/restore rehearsal.
- Migration rehearsal dengan production-like data volume.
- Observability dashboard, alert, runbook, dan rollback plan.

### UAT and Release

- UAT menggunakan environment dan data sintetis representatif.
- Defect critical/high ditutup.
- Product owner memberikan release sign-off.
- Deployment, smoke test, monitoring, dan rollback dilaksanakan sesuai runbook.

### Exit Criteria

- Security, accessibility, performance, dan operational checks lulus.
- Backup dapat direstore.
- UAT serta release approval terdokumentasi.
- Tidak ada critical/high defect terbuka.

---

## 17. Critical Path

```text
Phase 0 Baseline Accepted
  → Phase 1 Frontend Foundation
  → Phase 2 Shared UX and Mock Domain
  → Phase 3–5 Role Frontends
  → Phase 6 Frontend Preview Approval dan Alignment Dua Dimensi
  → Phase 6 Final Approval
  → Phase 7 Backend and Database Foundation
  → Phase 8 Core API Integration
  → Phase 9 Workflow/Report Integration
  → Phase 10 Hardening and Release
```

Phase 3, 4, dan 5 dapat overlap setelah shared component dan mock contract pada
Phase 2 stabil, tetapi tetap digabungkan untuk Phase 6 review.
Temuan penyelarasan dimension dari review diselesaikan sebagai bagian Phase 6 sebelum
approval final dan sebelum pekerjaan backend dimulai.

---

## 18. Safe Parallel Work

### Sebelum Preview Approval

- Shared component dapat berjalan paralel dengan fixture/schema validation.
- Satker, Pimpinan, dan Admin screens dapat berjalan paralel setelah shell stabil.
- Accessibility review dapat mengikuti setiap completed page group.
- OpenAPI clarification dapat dilakukan paralel, tetapi contract change harus
  dikomunikasikan ke seluruh frontend stream.

### Setelah Preview Approval

- Backend module dapat berjalan paralel jika migration ownership jelas.
- HTTP adapter dapat dibuat paralel dengan endpoint setelah example response stabil.
- Dashboard query dan report rendering dapat paralel setelah domain transactions stabil.

### Tidak Aman Diparalelkan

- Dua agent mengubah schema/contract yang sama tanpa satu owner.
- UI membuat field baru sementara backend mengikuti OpenAPI lama.
- Backend dimulai sebelum Phase 6 approval.
- Dashboard aggregation dibuat sebelum calculation rules stabil.

---

## 19. Task Template untuk Agent

Setiap task implementation minimal mencantumkan:

```markdown
## Objective

## Source Documents

## Role and Organization Scope

## Routes / OpenAPI Operations

## Data and Mock Scenario

## Business Rules

## UI States
- Loading
- Empty
- Error
- Forbidden
- Validation error
- Success
- Read-only due to period or workflow

## Tests

## Definition of Done
```

Untuk frontend task, tambahkan viewport yang diuji dan page-specific design-system
override jika ada. Untuk backend task, tambahkan migration, transaction boundary,
authorization, audit, dan idempotency requirement.

---

## 20. Phase Completion Checklist

Sebelum phase ditandai complete:

- Deliverable tersedia di repository.
- OpenAPI, typed model, fixture, dan implementasi tidak bertentangan.
- Lint, typecheck, test, dan build lulus sesuai phase.
- Role, permission, dan Organization Scope diuji.
- Loading, empty, error, forbidden, dan success state tersedia untuk UI.
- Responsive dan accessibility check dijalankan untuk frontend.
- Migration dan persistence check dijalankan mulai Phase 7.
- Audit tersedia jika diwajibkan.
- Dokumentasi diperbarui.
- Tidak ada TODO kritis tersembunyi.
- Exit criteria dibuktikan, bukan diasumsikan.

---

## 21. Requirement Traceability

Saat `docs/REQUIREMENTS_TRACEABILITY.md` dibuat, setiap requirement berprioritas P0
(bukan Phase 0) minimal dipetakan ke:

```text
Requirement
→ Business Rule
→ Role and Organization Scope
→ Frontend route/component
→ Mock scenario
→ OpenAPI operation
→ Database table
→ Automated test
→ Delivery phase
```

Plan ini tidak menggantikan task tracker. Task tracker menyimpan status harian;
dokumen ini menyimpan urutan, dependency, approval gate, dan baseline delivery.
