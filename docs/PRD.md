# PRD BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**Scope:** Reusable MVP untuk proyek pemerintah  
**Baseline Roles:** Satker/OPD, Pimpinan, Admin  
**Public/Guest:** Out of Scope MVP  
**Status:** Updated Baseline  
**Version:** 1.4  
**Last Updated:** 30 Agustus 2026  

---

## 1. Product Overview

Baseline Web E-Monev adalah platform monitoring dan evaluasi pemerintah yang menghubungkan rencana/target dengan realisasi kinerja dan keuangan; membandingkan target dengan aktual; mencatat evaluasi; menjalankan review/revisi/verifikasi; serta menyajikan dashboard dan laporan.

### Product Goal

- Satu reusable core untuk berbagai proyek e-Monev pemerintah.
- Mengurangi rekap manual dan data tersebar.
- Menyatukan target, realisasi, deviasi, evaluasi, dan status pelaporan.
- Menyediakan dashboard actionable untuk Satker/OPD dan Pimpinan.
- Menjaga data period-aware, role-aware, dan auditable.

### MVP Scope

- Authentication & account.
- Institution profile & branding.
- User, role, organization scope.
- Organization/Satker/OPD.
- Tahun anggaran & periode.
- Program/kegiatan/subkegiatan, indikator, target, pagu.
- Input realisasi periodik.
- Target vs actual & deviasi.
- Submit, review, revision, verify, re-open, dan penutupan periode.
- Dashboard Satker/OPD & Pimpinan.
- Laporan PDF/Excel.
- Master data, admin, audit trail.

### Post-MVP / Project-Specific

- Public/Guest dashboard.
- SIPD/SIRUP/SP2D/e-SAKIP integration.
- Package/contract, GIS/map.
- Corrective action.
- Advanced notification.
- SSO/MFA.
- Regulatory/custom report designer.
- Announcement, full calendar, dashboard personalization.

---

## 2. User Roles

### Role 1 — Satker / OPD

**User Story**

Sebagai pengguna Satker/OPD, saya ingin melihat target unit saya dan memperbarui realisasi secara periodik agar progres pelaksanaan dapat dimonitor dan dievaluasi tanpa rekap manual.

**Primary Jobs**

- Lihat target.
- Input realisasi.
- Simpan draft.
- Submit.
- Lihat status review.
- Perbaiki data jika revision requested.
- Lihat dashboard & laporan unit sendiri.

### Role 2 — Pimpinan

**Definition**

Pimpinan merupakan satu role yang mencakup fungsi monitoring eksekutif, pengelolaan target, anggaran/pagu dan threshold, review, request revision, verify sebagai keputusan akhir, dan re-open sesuai organization scope.

**User Story**

Sebagai pimpinan, saya ingin melihat realisasi lintas unit, membandingkan target dengan aktual, dan mengevaluasi deviasi agar saya dapat menentukan apakah laporan diterima, perlu direvisi, atau membutuhkan perhatian.

**Primary Jobs**

- Lihat dashboard agregat.
- Filter & drill-down.
- Review submission.
- Lihat target, actual, deviasi.
- Kelola target tahunan, periodik, dan kumulatif sesuai organization scope.
- Tetapkan pagu awal per kegiatan/subkegiatan melalui hierarki
  `OPD → Program → Kegiatan → Subkegiatan opsional` dan kelola revisinya
  menggunakan versioning.
- Kelola severity threshold dan periode berlakunya.
- Request revision.
- Verify sebagai keputusan akhir.
- Re-open sesuai aturan workflow.
- Lihat laporan.

### Role 3 — Admin

**User Story**

Sebagai admin, saya ingin mengelola pengguna, struktur organisasi, periode, master data, dan identitas instansi agar aplikasi dapat digunakan sesuai kebutuhan proyek tanpa perubahan source code untuk konfigurasi dasar.

**Primary Jobs**

- Institution profile & branding.
- User, role, permission, scope.
- Organization.
- Master data.
- Tahun anggaran & periode.
- Audit trail.
- Konfigurasi dasar.

---

## 3. Access Model

Baseline menggunakan tiga role aplikasi. Permission tetap digunakan sebagai hak aksi di dalam sistem, tetapi tidak membentuk role Pimpinan yang terpisah.

**Effective Permission**

```text
User + Role + Organization Scope = Effective Permission
```

### Baseline Roles

- Satker/OPD
- Pimpinan
- Admin

### Kebijakan Organization Scope per Role

- Satker wajib diberi tepat satu scope OPD aktif oleh Admin.
- Pimpinan dan Admin tidak memilih scope secara manual; keduanya otomatis terpasang
  pada Institution deployment dengan cakupan seluruh Organization di bawahnya.
- Perubahan role ke Satker wajib disertai pilihan OPD. Perubahan role dari Satker ke
  Pimpinan/Admin mengganti scope lama menjadi scope Institution secara otomatis.

### Baseline Role Capabilities

| Role | Kapabilitas Utama |
|---|---|
| Satker/OPD | Melihat target, mengisi realisasi, menyimpan draft, submit, memperbaiki revision, resubmit, serta melihat dashboard dan laporan pada organization scope sendiri. |
| Pimpinan | Mengelola target, pagu, dan threshold; melihat dashboard agregat dan drill-down; review submission, request revision, verify sebagai keputusan akhir, re-open, serta melihat dan mengekspor laporan sesuai organization scope. |
| Admin | Mengelola institution, branding, user, role, organization scope, organization, master data, tahun/periode, konfigurasi teknis, impor master data, serta audit trail. Admin tidak mengubah target, pagu, atau threshold. |

### Contoh

- Satker Dinas PUPR hanya dapat melihat dan mengubah data Dinas PUPR.
- Pimpinan hanya dapat mengelola planning, memonitor, review, verify, atau re-open data pada scope kewenangannya.
- Admin mengelola konfigurasi teknis sistem dan master data, bukan keputusan target, pagu, atau threshold.

---

## 4. Core Flow & Status

### Core Flow

```text
Rencana/Target
→ Realisasi Periodik
→ Target vs Actual
→ Deviasi
→ Evaluasi
→ Review/Revision/Verification
→ Dashboard & Laporan
→ Keputusan
```

### Workflow Status

```text
Draft
→ Submitted
→ In Review
├→ Revision Requested → Resubmitted → In Review
└→ Verified
```

### Rules

- Draft editable.
- Submitted, Resubmitted, dan In Review tidak editable oleh Satker/OPD.
- Revision Requested membuka kembali data.
- Verified merupakan status final, data resmi, dan read-only.
- Penguncian administratif dilakukan melalui status periode `CLOSED`, bukan status submission tambahan.
- Re-open Verified hanya dapat dilakukan oleh role berizin, wajib menyertakan alasan, membuat revision baru, dan diaudit.
- Perubahan status wajib masuk audit trail.

### Allowed State Transitions

| From | Action | To | Baseline Actor |
|---|---|---|---|
| Draft | Submit | Submitted | Satker/OPD |
| Submitted | Start Review | In Review | Pimpinan |
| In Review | Request Revision | Revision Requested | Pimpinan |
| Revision Requested | Resubmit | Resubmitted | Satker/OPD |
| Resubmitted | Start Review | In Review | Pimpinan |
| In Review | Verify | Verified | Pimpinan |
| Verified | Re-open | Revision Requested | Pimpinan/Admin dengan permission re-open |

Transisi selain yang tercantum pada tabel ditolak oleh server. Re-open tidak menghapus revision Verified sebelumnya; sistem membuat revision baru dan mempertahankan histori data resmi.

---

## 5. Big User Flow

### Satker / OPD

```text
Login
→ Beranda
→ Monitoring Saya
→ Pilih Periode
→ Pilih Item
→ Lihat Target
→ Input Realisasi
→ Simpan Draft
→ Submit
→ Menunggu Review
```

Jika `Revision Requested`:

```text
Baca Catatan
→ Edit
→ Resubmit
```

Jika `Verified`:

```text
Read-only sebagai data resmi
→ Menunggu penutupan administratif periode
→ Periode Closed
```

### Pimpinan

```text
Login
→ Dashboard
→ Filter Tahun/Periode/Organisasi
→ Kelola Target/Anggaran/Threshold
→ Lihat KPI/Deviasi
→ Evaluasi/Pending Review
→ Buka Submission
→ Target vs Actual
→ Catatan Evaluasi
→ Request Revision atau Verify
```

### Admin

```text
Login
→ Dashboard Admin
→ Setup Institution
→ Organisasi
→ User/Role/Scope
→ Tahun & Periode
→ Master Data
→ Audit
```

---

## 6. Navigation

### Authentication Routing

```text
GET /
→ tanpa session: /login
→ Satker: /satker
→ Pimpinan: /pimpinan
→ Admin: /admin
```

User tidak mengganti role dari header. Satu akun mempunyai satu role utama; untuk
masuk sebagai akun lain user wajib Logout dan login kembali. Route guard frontend
meningkatkan UX, sedangkan backend tetap menjadi otoritas authorization.

### Satker / OPD

- Dashboard
- Monitoring Saya (mencakup pemantauan dan Pelaporan/Realisasi)
- Riwayat Submission
- Laporan
- Profil

### Pimpinan

- Dashboard
- Evaluasi
- Target & Anggaran
- Laporan
- Profil

### Admin

- Dashboard
- User
- Organisasi
- Master Data
- Tahun & Periode
- Institution & Branding
- Audit Trail
- Pengaturan
- Profil

Menu ditampilkan berdasarkan permission.

---

## 7. Global Header, Footer & Branding

### Header

Header menampilkan:

- Logo.
- Nama aplikasi.
- Nama instansi.
- Tahun anggaran aktif.
- Avatar.

**Interaction**

- Klik **Logo/Nama** → Beranda/Dashboard.
- Klik **Tahun** → selector tahun yang boleh diakses.
- Klik **Avatar** → Profil, Ganti Password, Bantuan, Logout.

### Footer Template

- Agency Name.
- Address.
- Email.
- Phone.
- Website.
- Helpdesk.
- Copyright.
- Privacy/Help link optional.

### Institution & Branding — Admin

**Field**

- Application Name.
- Agency Name / Short Name.
- Primary/Secondary Logo.
- Favicon.
- Login Visual.
- Address, Email, Phone, Website.
- Helpdesk Contact.
- Footer/Copyright.
- Report Header/Footer.
- Primary Theme Token.

**Interaction**

Klik **Simpan** → konfigurasi disimpan dan preview branding diperbarui.

---

## 8. Authentication & Account

### Login Page

Menampilkan:

- Logo/nama instansi.
- Username/email.
- Password.
- Login.
- Lupa Password.
- Helpdesk.

Pada local frontend sebelum backend tersedia, field yang sama menggunakan akun demo
melalui mock auth adapter. Role diturunkan dari akun demo, bukan dipilih melalui
dropdown atau role switcher.

### Interaction

**Klik Login**

- Valid → masuk sesuai role.
- Invalid → error autentikasi.

**Klik Lupa Password**

→ form reset password.

**Klik Ganti Password**

→ Password lama + password baru + konfirmasi.

**Klik Logout**

→ session berakhir, state identitas dibersihkan, kembali ke Login.

Mengakses route terproteksi tanpa session mengarahkan ke Login. Mengakses route role
lain dengan session aktif menampilkan Forbidden tanpa membocorkan data.

### MVP Security

- Secure session.
- Session expiration.
- Password hashing.
- Login rate limit.
- Server-side authorization.

---

## 9. Beranda

### Satker / OPD

Menampilkan:

- User & organisasi.
- Tahun aktif.
- Periode aktif.
- Deadline.
- Status periode.
- Work Queue:
  - Belum Diisi
  - Draft
  - Revision Requested
  - Submitted
  - Verified

**Klik salah satu Work Queue**  
→ Monitoring Saya terbuka dengan filter status terkait.

### Pimpinan

→ langsung ke Dashboard, ringkasan Pending Review, atau pengelolaan Target, Anggaran, dan Threshold sesuai scope.

### Admin

Menampilkan:

- User aktif.
- Organisasi aktif.
- Periode aktif.
- Ringkasan submission.
- Recent activity.

---

## 10. Dashboard Satker / OPD

### Global Filter

- Tahun.
- Periode.
- Organisasi jika multi-scope.

### KPI

- Total Anggaran/Pagu.
- Target.
- Realisasi.
- Deviasi.
- Status Pelaporan.

Target, actual, dan deviasi dapat ditampilkan sebagai nilai periodik maupun kumulatif. Mode tampilan harus diberi label dengan jelas dan tidak boleh dicampur dalam satu perhitungan.

### Configurable Dimensions

- Kinerja.
- Keuangan.

### Sections

- Target vs Actual.
- Trend periodik.
- Kinerja dan Keuangan.
- Status Pelaporan.
- Major Deviations.
- Program/Kegiatan Summary.

Grafik tren memisahkan Dimension Kinerja dan Keuangan dan hanya membandingkan
Target dengan Actual untuk satu Dimension pada satu waktu. User dapat memilih
`Semua program` atau satu Program. Agregat seluruh Program wajib mengikuti
Aggregation Method yang valid; Keuangan menggunakan total target nominal dan
realisasi terhadap total Pagu aktif, bukan rata-rata persentase Program.

### Interaction

**Klik Total Anggaran**  
→ breakdown Program/Kegiatan/Pagu/Realisasi.

**Klik Target/Realisasi**  
→ daftar monitoring item.

**Klik Deviasi**  
→ daftar item berisi target, actual, deviasi, severity; default urut deviasi terbesar.

### Calculation & Aggregation

- Nilai deviasi absolut: `Deviation = Actual - Target`.
- Persentase deviasi jika `Target != 0`: `Deviation % = ((Actual - Target) / ABS(Target)) × 100%`.
- Jika `Target = 0`, persentase deviasi tidak dihitung dan UI menampilkan `N/A`; nilai absolut tetap ditampilkan.
- Sistem menyimpan nilai periodik dan kumulatif beserta tipe nilainya.
- Nilai kumulatif harus dapat direkonsiliasi terhadap nilai periodik penyusunnya.
- Anggaran dan realisasi keuangan diagregasi dengan penjumlahan.
- Arah performa indikator baseline: `HIGHER_IS_BETTER`, `LOWER_IS_BETTER`, dan `TARGET_RANGE`.

**Klik Program/Kegiatan**  
→ Detail Monitoring Item.

---

## 11. Pelaporan / Realisasi

### List

Menampilkan:

- Tahun, periode.
- Program, kegiatan, subkegiatan optional.
- Indikator.
- Target.
- Actual.
- Deviasi.
- Status.

### Filter

- Tahun.
- Periode.
- Program/Kegiatan.
- Status.
- Search kode/nomenklatur.

### Interaction

**Klik row**  
→ Detail Monitoring Item.

**Klik Submit**

1. Sistem menjalankan validasi.
2. Jika valid → status `Submitted`.
3. Jika tidak valid → tampil field dan koreksi yang diperlukan.

---

## 12. Detail Monitoring Item

### Header

Menampilkan:

- Organization.
- Program.
- Kegiatan.
- Subkegiatan/Komponen optional.
- Indikator.
- PIC optional.
- Tahun.
- Periode.
- Status.

### Tabs MVP

- Overview
- Target
- Realisasi
- Evaluasi
- Riwayat

### Overview

Menampilkan:

- Pagu.
- Target, Actual, Deviasi, dan Severity Kinerja.
- Target Keuangan kumulatif pada periode aktif.
- Realisasi Keuangan kumulatif dalam nominal dan persentase terhadap Pagu aktif.
- Deviasi serta Severity Keuangan yang dihitung terhadap Target Keuangan, bukan
  terhadap Pagu.
- Status workflow.
- Evaluasi terakhir.

Jika Target Keuangan belum ditetapkan, UI menampilkan `Target keuangan belum
ditetapkan`; Deviasi dan Severity Keuangan menjadi `N/A` dan tidak boleh dianggap nol.

**Klik detail** → tab terkait.

### Target

Menampilkan:

- Indikator.
- Satuan.
- Target tahunan.
- Target periode.
- Tipe nilai target: periodik/kumulatif.
- Pagu aktif dan nomor versinya.
- Sumber dana optional.
- PIC.

Pimpinan menggunakan alur pembuatan Target berikut:

```text
Pilih OPD
→ Pilih Kegiatan
→ Pilih Dimension: Performance atau Financial
→ Pilih Indikator sesuai Dimension
→ Pilih Tahun dan Target Horizon
→ Jika Period: pilih Periode dan Value Type
→ Masukkan nilai sesuai satuan Indikator
→ Simpan
```

- Target `ANNUAL` tidak memiliki Periode dan Value Type.
- Target `PERIOD` wajib memiliki Periode dan Value Type `PERIODIC` atau
  `CUMULATIVE`.
- Target Performance menggunakan satuan Indicator terkait.
- Target Financial merupakan rencana penyerapan dan berbeda dari Pagu. Jika Pagu
  aktif tersedia, UI menampilkan estimasi nominal sebagai informasi; nilai yang
  disimpan tetap berupa persentase.

**Klik Edit Target** → form jika berhak.  
**Klik Simpan** → validasi + audit history.

### Realisasi

Input:

- Performance Actual jika aktif.
- Financial Actual jika aktif.
- Tipe nilai realisasi: periodik/kumulatif.
- Notes.
- Cause/Explanation jika deviasi.

**Action**

- **Simpan Draft** → data tersimpan, belum direview.
- **Submit** → validasi lalu `Submitted`.
- **Revision Requested** → catatan Pimpinan muncul; user dapat edit/resubmit.
- **Verified** → data resmi dan read-only.

### Evaluasi

**Satker**

Read-only, melihat catatan/status.

**Pimpinan**

Melihat:

- Target.
- Actual.
- Deviasi.
- Severity.
- Notes.
- Cause.
- Review History.

Input:

- Evaluation Note.
- Review Comment.

**Klik Request Revision**

→ modal alasan revisi wajib  
→ status `Revision Requested`.

**Klik Verify**

→ hanya tersedia untuk submission berstatus `In Review` dan Pimpinan pada organization scope terkait  
→ confirmation bahwa laporan akan menjadi data resmi  
→ status `Verified`  
→ submission langsung read-only dan dapat digunakan dalam laporan resmi.

### Riwayat

Kolom:

- Timestamp.
- User.
- Action.
- Status.
- Field.
- Previous Value.
- New Value.
- Reason.

**Klik row** → detail perubahan.

---

## 13. Dashboard Pimpinan

### Filter

- Tahun.
- Periode.
- Organization.
- Program/Kegiatan.
- Status.

### KPI

- Total Pagu.
- Target.
- Realisasi.
- Deviasi.
- Submission Completeness.
- Pending Review.

### Sections

- Target vs Actual.
- Trend.
- Kinerja dan Keuangan.
- Organization Comparison.
- Submission Completeness.
- Major Deviations.
- Pending Review Queue.

### Organization Table

| Organization | Kinerja | Keuangan | Kelengkapan | Pending | Aksi |
|---|---:|---:|---:|---:|---|

Tabel ringkasan Organization tidak menampilkan kolom deviasi. Nilai dan severity
deviasi ditampilkan pada setiap Kegiatan di Organization Detail agar konteks target
dan actual tetap terlihat tanpa membuat agregasi indikator pada level Program.

### Interaction

**Klik Organization**  
→ Organization Detail: KPI dan Program/Kegiatan. Setiap baris Kegiatan menampilkan
Target/Actual, nilai deviasi, severity deviasi, dan status workflow secara terpisah.

**Klik Pending Review**  
→ Evaluasi terfilter `Submitted/Resubmitted`.

**Klik Major Deviation**  
→ Detail Monitoring Item > Evaluasi.

---

## 14. Evaluasi / Review Queue

### Menampilkan

- Organization.
- Program/Kegiatan/Subkegiatan.
- Periode.
- Submitted By/At.
- Target.
- Actual.
- Deviasi.
- Severity.
- Status.

Pada Detail Review, Pimpinan juga melihat panel Keuangan yang memisahkan Pagu,
Target Keuangan kumulatif, Realisasi Keuangan kumulatif, realisasi terhadap Pagu,
Deviasi Keuangan, Performance Gap, dan Severity. Metadata teknis threshold tidak
ditampilkan pada panel operasional.

### Tabs

- Pending Review.
- Revision Resubmitted.
- Verified.

**Klik submission**  
→ Detail Monitoring Item > Evaluasi.

**Bulk verification:** out of scope MVP.

---

## 15. Laporan

### MVP Report Konsolidasi

Sistem menghasilkan satu laporan konsolidasi yang selalu mencakup:

- Rekap Monitoring.
- Realisasi per Organization.
- Target vs Actual.
- Deviasi.
- Status/Kelengkapan Pelaporan.

Pengguna tidak memilih jenis laporan. Preview, PDF, dan Excel menggunakan cakupan
bagian yang sama.

### Filter

- Organization sesuai effective scope pengguna.
- Periode yang sudah mencakup tahun anggaran.

### Interaction

**Klik Preview PDF**

→ simulasi halaman A4 yang menampilkan kop instansi, filter, mode data, seluruh
bagian laporan konsolidasi, metadata, dan nomor halaman sebelum diunduh.

**Klik Preview Excel**

→ simulasi workbook dengan sheet Ringkasan, Realisasi Organization, Target vs
Actual, Deviasi, Kelengkapan, dan Metadata sebelum diunduh.

Preview dan file hasil ekspor wajib menggunakan dataset serta filter yang sama.

**Klik Export PDF**

→ PDF dengan:

- logo.
- nama instansi.
- header/footer.
- periode/filter.
- Generated By/At.

**Klik Export Excel**  
→ spreadsheet sesuai filter.

### Official Report Rule

- Preview operasional dapat menyertakan data non-resmi jika status ditampilkan dengan jelas.
- Report resmi hanya mengambil snapshot data berstatus `Verified`.
- Report resmi wajib mencantumkan status data, versi pagu, waktu pembuatan, pembuat, dan filter yang digunakan.
- Re-open tidak mengubah report resmi yang telah dihasilkan; report berikutnya menggunakan revision terbaru setelah kembali Verified.

Report RKPD/DAK/Monitoring Meja/regulasi khusus → project-specific extension.

---

## 16. Admin — User Management

### List

- Nama.
- Username/Email.
- Role.
- Organization Scope: OPD untuk Satker; Institution otomatis untuk Pimpinan/Admin.
- Status.
- Last Login optional.

### Action

- Tambah.
- Edit.
- Activate/Deactivate.
- Reset Password.
- Assign Role.
- Assign Scope OPD hanya untuk role Satker.

### Interaction

**Klik Tambah User** → form user.  
**Klik Edit** → detail user/access.  
**Pilih Satker** → field Scope OPD tampil dan wajib dipilih.

**Pilih Pimpinan/Admin** → scope Institution terpasang otomatis dan field pemilih OPD tidak ditampilkan.

**Deactivate** → login ditolak, audit history tetap ada.

---

## 17. Admin — Organization

### Entity

- Institution.
- Organization/Satker/OPD.
- Unit optional.
- Parent.
- Responsible Officer optional.
- Status.

### Interaction

**Klik Tambah Organization**

Form:

- Code.
- Name.
- Parent.
- Type/Label.
- Status.

**Klik Organization**

→ detail, child units, scoped users.

**Rule:** label `Satker/OPD` harus configurable, tidak hard-coded.

---

## 18. Admin — Master Data

### Scope dan Alur Navigasi

Master data perencanaan dikelola dengan alur:

```text
Pilih OPD
→ Program
→ Kegiatan
→ Subkegiatan
→ Indikator
```

- Admin WAJIB memilih OPD sebelum daftar Program, Kegiatan, Subkegiatan, atau
  Indikator ditampilkan.
- OPD terpilih menjadi scope aktif dan harus tetap terlihat selama Admin
  menelusuri atau mengubah hierarki tersebut.
- Pilihan induk pada form hanya berasal dari OPD aktif.
- Satuan dan Sumber Dana merupakan referensi global deployment dan dapat dibuka
  tanpa memilih OPD.

### Minimum

- Program.
- Kegiatan.
- Subkegiatan optional.
- Indikator.
- Satuan.
- Sumber Dana optional.
- Reference status.

### Action

- Tambah.
- Edit.
- Activate/Deactivate.
- Search.
- Import basic Excel/CSV.

### Import Flow

```text
Upload
→ Validation
→ Preview
→ Import
→ Result Summary
```

Advanced mapping/integration → post-MVP.

---

## 19. Admin — Tahun & Periode

### Tahun Anggaran

- Tahun.
- Status aktif.
- Start/End date.

### Periode

- Nama.
- Start/End.
- Submission deadline.
- Status.

Cycle dapat dipilih:

- Monthly.
- Quarterly.
- Semester.

### Interaction

**Klik Open Period** → Satker dapat input/submit.  
**Klik Close** → input baru ditutup.  
**Klik Re-open** → reason wajib + audit event.

Re-open periode tidak otomatis membuka semua submission. Submission Verified yang perlu dikoreksi harus di-reopen secara eksplisit oleh user berizin agar revision baru dapat dibuat.

---

## 20. Admin — Audit Trail

### Minimum Events

- Login/logout.
- Create.
- Update.
- Deactivate/Delete.
- Submit.
- Request Revision.
- Verify.
- Verify.
- Submission Re-open.
- Period Open/Close/Re-open.
- Import.
- Export.
- Role/Permission Change.
- Configuration Change.

### Record

- Actor.
- Action.
- Entity.
- ID.
- Timestamp.
- Previous/New Value.
- Organization.
- Reason.

### Retention & Integrity

- Audit trail bersifat append-only dan tidak dapat diubah atau dihapus melalui fungsi aplikasi normal.
- Default retention produk adalah tanpa batas selama deployment aktif.
- Kebijakan retention dapat dikonfigurasi sesuai regulasi proyek, tetapi data yang melewati masa aktif dipindahkan ke arsip terproteksi, bukan di-overwrite.
- Setiap perubahan status, re-open, revisi pagu, perubahan permission, export resmi, dan perubahan konfigurasi wajib menghasilkan audit event.

### Filter

- Date.
- User.
- Organization.
- Action.
- Entity.

**Klik row** → detail perubahan.

---

## 21. Data Model Baseline

```text
Institution
→ Organization
→ Unit [optional]
→ Program
→ Activity
→ Subactivity [optional]
```

### Core Supporting Entities

- Indicator.
- Target.
- Budget Version.
- Funding Source.
- Period.
- Realization Revision.
- Deviation.
- Evaluation.
- Workflow Status.
- User.
- Role.
- Permission.
- Audit Event.

### Baseline Data Constraints

- Satu deployment hanya memiliki satu Institution induk aktif.
- Satu Institution dapat memiliki banyak Organization/Satker/OPD dan Unit bertingkat.
- Target dan Realization wajib memiliki Tahun, Periode, Organization, Indicator, dan dimension aktif.
- Nilai periodik dan kumulatif disimpan dengan penanda tipe nilai serta tidak boleh saling menggantikan.
- Budget menggunakan versioning. Perubahan pagu membuat versi baru dengan `effective_at`, actor, reason, dan referensi versi sebelumnya.
- Budget version yang digunakan oleh submission dan report resmi harus dapat ditelusuri.
- Audit Event tidak memiliki operasi update/delete pada application service.

### Post-MVP

- Package.
- Contract.
- Evidence Repository.
- Corrective Action.
- GIS.
- Integration Mapping.

---

## 22. Business Rules MVP

- **BR-01** Realisasi wajib terkait planning/target baseline.
- **BR-02** Setiap realisasi wajib mempunyai Tahun dan Periode.
- **BR-03** User hanya dapat mengubah organization scope yang diizinkan.
- **BR-04** Target vs Actual dihitung hanya untuk dimension aktif.
- **BR-05** Threshold/severity configurable per project/KPI.
- **BR-06** Submit wajib lolos validation.
- **BR-07** Submitted tidak editable sampai Revision Requested/re-open.
- **BR-08** Verified merupakan data resmi dan read-only.
- **BR-09** Perubahan penting wajib diaudit.
- **BR-10** Terminology Satker/OPD dan optional hierarchy tidak boleh hard-coded.
- **BR-11** Deviasi dihitung menggunakan `Actual - Target`.
- **BR-12** Sistem menyimpan nilai periodik dan kumulatif dengan tipe nilai yang eksplisit.
- **BR-13** Anggaran dijumlahkan; indikator hanya diagregasi menggunakan metode yang dikonfigurasi.
- **BR-14** Hanya state transition yang didefinisikan yang diperbolehkan.
- **BR-15** Verified merupakan status final workflow normal dan menjadi keputusan resmi Pimpinan.
- **BR-16** Verified mengunci submission; re-open memerlukan permission, alasan, revision baru, dan audit event.
- **BR-17** Satu deployment hanya melayani satu instansi induk dengan multi-Organization/Satker/OPD di bawahnya.
- **BR-18** Revisi pagu membuat Budget Version baru dan tidak boleh menimpa versi sebelumnya.
- **BR-19** Report resmi hanya berasal dari data Verified.
- **BR-20** Threshold severity configurable per project/dimension/KPI dan mempunyai default baseline.
- **BR-21** Audit trail bersifat append-only dengan retention configurable.

---

## 23. Baseline Design Decisions

| ID | Area | Keputusan Baseline MVP |
|---|---|---|
| DR-01 | Target & Deviasi | `Deviation = Actual - Target` |
| DR-02 | Periodisasi | Sistem menyimpan nilai periodik dan kumulatif. |
| DR-03 | Agregasi | Anggaran dijumlahkan; indikator tidak boleh dirata-rata tanpa aturan eksplisit. |
| DR-04 | Workflow | Hanya transisi state yang didefinisikan yang diperbolehkan. |
| DR-05 | Verification | `Verified` merupakan status final, data resmi, dan read-only. |
| DR-06 | Finality/Re-open | Submission Verified hanya dibuka melalui re-open berizin dan diaudit; penguncian administratif menggunakan Period `CLOSED`. |
| DR-07 | Deployment | Satu instansi induk per deployment, dengan multi-OPD/Satker di bawahnya. |
| DR-08 | Revisi Pagu | Pagu menggunakan versioning dan tidak di-overwrite. |
| DR-09 | Laporan Resmi | Official report hanya berasal dari data Verified. |
| DR-10 | Severity | Threshold configurable dengan default baseline. |
| DR-11 | Retention | Audit append-only; retention configurable dengan default produk. |

### Default Severity Baseline

Severity dihitung dari gap terhadap target setelah memperhitungkan arah performa indikator:

| Severity | Baseline Performance Gap |
|---|---:|
| On Track | `>= 0%` |
| Warning | `>= -10%` dan `< 0%` |
| Critical | `< -10%` |

- Untuk `HIGHER_IS_BETTER`, performance gap mengikuti persentase deviasi.
- Untuk `LOWER_IS_BETTER`, arah performance gap dibalik untuk penilaian severity tanpa mengubah nilai deviasi dasar `Actual - Target`.
- Untuk `TARGET_RANGE`, konfigurasi wajib mempunyai batas minimum dan maksimum.
- Threshold dapat dioverride per deployment, dimension, atau indikator. Konfigurasi paling spesifik berlaku.

---

## 24. Validation & NFR MVP

### Data Validation

- Required field.
- Numeric/date range.
- Duplicate prevention.
- Referential integrity.
- Organization scope.
- Period state.
- Workflow state.

Error harus menyebut:

```text
Field + Problem + Expected Correction
```

### Security

- HTTPS/TLS.
- Password hashing.
- Secure session.
- Server-side authorization.
- RBAC + organization isolation.
- Input validation.
- CSRF jika applicable.
- XSS/SQL injection prevention.
- Rate limiting.
- Secrets management.
- Audit logging.

### Usability

- Responsive web.
- Consistent navigation.
- Status visible.
- Search/filter.
- Loading/empty/error/success state jelas.

### Accessibility

Arah desain: **WCAG AA**.

### Reliability

- Transaction integrity.
- Duplicate prevention.
- Graceful error.
- Automated database backup.
- Restore procedure.

### Maintainability

- Configuration over customization.
- Modular code.
- Project-specific labels/config tidak membutuhkan fork besar.

---

## 25. MVP Priority

### P0

- Authentication.
- Institution Profile & Branding.
- User/Role/Scope.
- Organization.
- Tahun/Periode.
- Master Data.
- Target.
- Realisasi.
- Target vs Actual.
- Deviasi.
- Submission.
- Revision.
- Verify sebagai keputusan akhir.
- Dashboard Satker.
- Dashboard Pimpinan.
- Evaluasi Queue.
- PDF/Excel.
- Audit.
- Validation.
- Security.

### P1 — Setelah Core Stabil

- Evidence/document upload.
- In-app notification.
- Advanced ranking.
- Corrective action.
- Custom report template.
- Advanced import mapping.
- SSO/MFA.

### Project-Specific Extension

- SIPD.
- SIRUP.
- SP2D/Finance.
- e-SAKIP.
- Package/Contract.
- GIS.
- Regulatory reports.
- Public/Guest Dashboard.

---

## 26. Out of Scope MVP

- Public/Guest persona/dashboard.
- Pengumuman & full calendar.
- Countdown sampai detik.
- Account security analytics panel.
- Drag-and-drop dashboard personalization.
- Native mobile/offline inspection.
- GPS/evidence authenticity.
- Risk engine.
- Corrective action workflow.
- External integrations.
- GIS.
- Contract/procurement management.
- Full financial administration.
- Full strategic planning authoring.

---

## 27. MVP Success Criteria

- Admin dapat setup instansi, organisasi, user, role, tahun, periode, dan master data.
- Satker dapat melihat target, input realisasi, draft, submit, dan tidak dapat mengakses organisasi lain.
- Pimpinan dapat melihat dashboard agregat dan drill-down.
- Pimpinan dapat request revision; Satker dapat edit/resubmit.
- Pimpinan berwenang dapat melakukan verify sebagai keputusan akhir; submission Verified read-only dan periode dapat ditutup secara administratif.
- Dashboard menampilkan target, actual, deviasi, dan status berdasarkan filter.
- Dashboard dapat membedakan nilai periodik dan kumulatif serta menerapkan agregasi yang valid.
- Report dapat preview/export PDF/Excel dengan identitas instansi; report resmi hanya memakai data Verified.
- Revisi pagu menghasilkan versi baru dan versi yang digunakan report resmi dapat ditelusuri.
- Audit trail append-only dapat menelusuri perubahan penting, termasuk re-open dan perubahan permission.
- Label Organization dapat dikonfigurasi menjadi Satker/OPD tanpa fork codebase.

---

## 28. Reference Dashboards

- https://simetrik.kaurkab.go.id/publik/dashboard_sakip
- https://simonev21.bintankab.go.id/
- https://emonev.kuansing.go.id/
- https://emonevadwil.kemendagri.go.id/login
- https://e-sakip.tangerangkota.go.id/sakip/dashboard4
- https://www.youtube.com/watch?v=F4grHzUUSpM&theme=dark

### Reference Principle

Benchmark digunakan untuk pola dashboard, filter, target/realisasi/deviasi, periodisasi, drill-down, dan executive monitoring. MVP tidak menyalin satu deployment secara literal; struktur harus reusable dan configurable.
