# GLOSSARY — BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**Version:** 1.2  
**Last Updated:** 29 Agustus 2026  
**Status:** Baseline  

---

## 1. Tujuan

Dokumen ini menjadi referensi istilah resmi untuk product, desain, kode, API, database, dokumentasi, pengujian, dan komunikasi antar-agent pada project Baseline E-Monev.

Tujuannya adalah:

- Mencegah perbedaan interpretasi istilah pemerintahan dan istilah teknis.
- Menentukan istilah canonical yang digunakan dalam kode.
- Menetapkan tiga role aplikasi beserta tanggung jawabnya.
- Menjaga terminology tetap reusable untuk deployment pemerintah yang berbeda.
- Menjadi rujukan saat menyusun database, API, UI, laporan, dan automated test.

Jika terdapat perbedaan istilah antara dokumen, urutan sumber kebenarannya adalah:

```text
PRD dan Baseline Design Decisions
→ Business Rules
→ Workflow/RBAC
→ Glossary
→ Implementasi
```

---

## 2. Aturan Terminologi

### 2.1 Canonical Term dan Display Label

Kode, API, dan database menggunakan istilah canonical berbahasa Inggris. UI dapat menggunakan label Indonesia yang configurable.

| Canonical Term | Default UI Label | Label Alternatif |
|---|---|---|
| Institution | Instansi | Pemerintah Daerah, Kementerian, Lembaga |
| Organization | Organisasi | OPD, Satker, Unit Kerja, Perangkat Daerah |
| Program | Program | Program |
| Activity | Kegiatan | Kegiatan |
| Subactivity | Subkegiatan | Subkegiatan, Komponen |
| Indicator | Indikator | Indikator Kinerja |
| Target | Target | Rencana |
| Actual/Realization | Realisasi | Capaian, Aktual |
| Budget | Pagu | Anggaran |
| Evaluation | Evaluasi | Penilaian |

Label `OPD`, `Satker`, dan hierarchy organisasi tidak boleh di-hard-code karena berbeda antar-deployment.

### 2.2 Penggunaan Istilah dalam Implementasi

- Gunakan `organization` sebagai istilah canonical, bukan `opd` atau `satker`.
- Gunakan `activity` sebagai istilah canonical untuk Kegiatan.
- Gunakan `subactivity` sebagai istilah canonical untuk Subkegiatan.
- Gunakan `actual` untuk nilai realisasi dan `realization` untuk record/proses pelaporan realisasi.
- Gunakan status workflow sebagaimana didefinisikan dalam dokumen ini dan PRD.
- Jangan membuat istilah, status, atau role baru tanpa memperbarui dokumen terkait.

---

## 3. Struktur Instansi dan Organisasi

### Institution — Instansi

Instansi induk pemilik satu deployment E-Monev. Baseline menetapkan satu Institution aktif per deployment.

Contoh:

- Pemerintah Kabupaten Sukamaju.
- Pemerintah Provinsi Jawa Barat.
- Kementerian Dalam Negeri.

Institution menyimpan identitas dan konfigurasi global seperti nama aplikasi, logo, alamat, helpdesk, header/footer laporan, theme token, dan label Organization.

Institution bukan unit pelapor dan bukan organization scope pengguna.

### Organization — Organisasi

Unit organisasi di bawah Institution yang menjadi pemilik program, target, pagu, realisasi, dan submission.

Label UI dapat berupa OPD, Satker, Dinas, Badan, Biro, Direktorat, atau Unit Kerja.

Contoh:

```text
Institution: Pemerintah Kabupaten Sukamaju
├── Organization: Dinas PUPR
├── Organization: Dinas Kesehatan
└── Organization: Bappeda
```

### Parent Organization — Organisasi Induk

Organization yang memiliki organization lain di bawahnya. Direpresentasikan menggunakan relasi `parent_id` agar hierarchy tidak dibatasi pada satu tingkat.

### Child Organization — Organisasi Turunan

Organization yang berada di bawah Parent Organization.

### Unit

Bagian organisasi yang lebih kecil, seperti Bidang, Bagian, UPTD, atau Subdirektorat. Dalam baseline, Unit sebaiknya tetap direpresentasikan sebagai Organization dengan `type` dan `parent_id`, bukan sebagai model yang terpisah.

### Organization Type — Tipe Organisasi

Klasifikasi configurable untuk membedakan jenis Organization, misalnya `OPD`, `DINAS`, `BADAN`, `BIRO`, `BIDANG`, atau `UPTD`.

### Organization Scope — Cakupan Organisasi

Daftar Organization yang boleh diakses oleh seorang user berdasarkan penugasannya. Scope berlaku pada pembacaan maupun perubahan data.

Contoh: user dengan role Satker pada Dinas PUPR tidak boleh melihat atau mengubah data Dinas Kesehatan, termasuk melalui request API langsung.

### Organization Isolation — Isolasi Organisasi

Aturan keamanan yang memastikan data sebuah Organization tidak dapat diakses oleh user di luar scope yang diizinkan. Validasi wajib dilakukan di backend.

---

## 4. Pengguna dan Akses

### User — Pengguna

Akun individu yang dapat melakukan autentikasi dan menggunakan aplikasi sesuai role, permission, dan organization scope.

### Satker/OPD

Role pengguna pelaksana yang melihat target, mengisi realisasi, menyimpan draft, submit, memperbaiki revision, resubmit, serta melihat dashboard dan laporan pada organization scope sendiri.

Canonical role key: `SATKER`.

### Pimpinan

Satu role yang menetapkan target, pagu, dan threshold serta mencakup fungsi monitoring eksekutif, dashboard agregat, drill-down, review, request revision, verify sebagai keputusan akhir, re-open, dan laporan sesuai organization scope.

Canonical role key: `PIMPINAN`.

### Admin

Role untuk mengelola konfigurasi teknis, user, role, organization scope, organization, periode, master data, institution/branding, impor master data, serta audit trail. Admin tidak mengubah target, pagu, threshold, Actual, atau keputusan verifikasi akhir laporan.

Canonical role key: `ADMIN`.

### Role

Kategori akses utama yang diberikan kepada user. Setiap role mempunyai kumpulan permission bawaan untuk menjalankan kapabilitasnya.

Baseline role:

- `SATKER`
- `PIMPINAN`
- `ADMIN`

Aktivitas input dan submit menjadi kapabilitas role Satker, sedangkan monitoring eksekutif, review, dan verify sebagai keputusan akhir menjadi kapabilitas role Pimpinan.

### Permission

Hak melakukan satu aksi tertentu terhadap resource. Permission diperiksa oleh backend pada setiap request yang relevan.

Contoh:

- `realization.read`
- `realization.update`
- `submission.submit`
- `submission.review`
- `submission.request_revision`
- `submission.verify`
- `submission.reopen`
- `report.export_official`
- `audit.read`

### Effective Permission — Hak Efektif

Hak aktual user setelah role, permission, dan organization scope digabungkan.

```text
User + Role + Organization Scope = Effective Permission
```

### RBAC — Role-Based Access Control

Model kontrol akses berdasarkan role dan permission. Pada E-Monev, RBAC selalu dikombinasikan dengan Organization Scope.

---

## 5. Perencanaan dan Struktur Kinerja

### Fiscal Year — Tahun Anggaran

Tahun yang menjadi konteks perencanaan, pagu, target, realisasi, evaluasi, dashboard, dan laporan.

### Period — Periode

Rentang pelaporan dalam satu Tahun Anggaran. Setiap realisasi wajib terkait satu Period.

Contoh: Januari, Triwulan I, atau Semester I.

### Period Cycle — Siklus Periode

Pola pembentukan periode dalam satu Tahun Anggaran.

Baseline cycle:

- `MONTHLY`
- `QUARTERLY`
- `SEMESTER`

### Active Period — Periode Aktif

Period yang sedang dipakai sebagai konteks default aplikasi. Active Period tidak selalu berarti terbuka untuk input; kemampuan input tetap mengikuti Period State.

### Period State — Status Periode

Kondisi administratif periode, minimal `OPEN` dan `CLOSED`.

- `OPEN`: input dan submit diperbolehkan sesuai workflow dan deadline.
- `CLOSED`: seluruh mutation pelaporan pada periode ditolak. Untuk melakukan koreksi, periode harus di-reopen terlebih dahulu; perubahan Period State tidak otomatis mengubah status Submission.

### Submission Deadline — Batas Pelaporan

Waktu terakhir Satker/OPD dapat mengirim submission pada suatu Period sesuai konfigurasi.

### Program

Kelompok kebijakan atau upaya terstruktur yang menjadi induk Activity.

### Activity — Kegiatan

Bagian dari Program yang mempunyai keluaran, indikator, target, dan/atau pagu.

### Subactivity — Subkegiatan

Bagian opsional di bawah Activity. Pada deployment tertentu labelnya dapat ditampilkan sebagai Komponen.

### Monitoring Item

Unit data yang dimonitor dan dilaporkan dalam suatu Tahun, Period, Organization, Indicator, dan dimension aktif. Monitoring Item menghubungkan planning baseline dengan target, actual, deviation, evaluation, dan workflow.

### Indicator — Indikator

Ukuran kuantitatif atau kualitatif untuk menilai pencapaian Program, Activity, atau Subactivity.

### Unit of Measure — Satuan

Satuan yang digunakan oleh Indicator, seperti persen, kilometer, dokumen, orang, atau unit.

### Dimension — Dimensi

Kategori pengukuran yang dapat diaktifkan sesuai kebutuhan deployment.

Baseline dimension:

- `PERFORMANCE` — Kinerja.
- `FINANCIAL` — Keuangan.

### Performance Direction — Arah Performa

Aturan untuk menafsirkan apakah nilai aktual menunjukkan performa yang lebih baik atau lebih buruk.

- `HIGHER_IS_BETTER`: nilai lebih tinggi lebih baik.
- `LOWER_IS_BETTER`: nilai lebih rendah lebih baik.
- `TARGET_RANGE`: nilai baik jika berada dalam rentang target.

Nilai Deviation tetap dihitung dengan `Actual - Target`; Performance Direction digunakan untuk menentukan Performance Gap dan Severity.

### Aggregation Method — Metode Agregasi

Aturan menggabungkan nilai dari beberapa item atau periode.

Baseline method:

- `SUM`: nilai dijumlahkan.
- `WEIGHTED_AVERAGE`: rata-rata berbobot.
- `LAST_VALUE`: menggunakan nilai terakhir.
- `NONE`: tidak boleh diagregasi.

Anggaran menggunakan `SUM`. Indicator tidak boleh diagregasi tanpa Aggregation Method eksplisit.

---

## 6. Target, Anggaran, dan Realisasi

### Target

Nilai yang direncanakan untuk suatu Indicator, dimension, Tahun, dan/atau Period.

### Annual Target — Target Tahunan

Target yang diharapkan tercapai pada akhir Tahun Anggaran.

### Periodic Target — Target Periodik

Target khusus untuk satu Period dan tidak secara otomatis mewakili akumulasi periode sebelumnya.

Contoh: target pekerjaan pada Triwulan II saja adalah 30 kilometer.

### Cumulative Target — Target Kumulatif

Target yang mencakup pencapaian dari awal Tahun Anggaran sampai akhir Period terkait.

Contoh: target sampai Triwulan II adalah 55 kilometer.

### Financial Target — Target Keuangan

Persentase rencana penyerapan anggaran yang ditetapkan Pimpinan untuk satu
Kegiatan dan Period. Target Keuangan dinilai terhadap Financial Actual pada
periode dan Value Type yang sama. Target ini terpisah dari Pagu dan Budget Version.

### Budget — Pagu/Anggaran

Nilai anggaran yang dialokasikan kepada Organization, Program, Activity, Subactivity, atau Monitoring Item sesuai model deployment.

### Budget Version — Versi Pagu

Snapshot pagu pada suatu versi. Perubahan pagu membuat versi baru dan tidak menimpa versi sebelumnya.

Setiap Budget Version minimal dapat ditelusuri melalui waktu berlaku, actor, reason, dan referensi versi sebelumnya.

### Active Budget Version — Versi Pagu Aktif

Budget Version terbaru yang berlaku untuk proses operasional. Laporan resmi tetap mencatat versi yang digunakan pada saat report dibuat.

### Budget Revision — Revisi Pagu

Proses membuat Budget Version baru karena perubahan nilai atau alokasi pagu. Budget Revision wajib diaudit.

### Funding Source — Sumber Dana

Referensi sumber pembiayaan, misalnya APBD, APBN, DAK, atau sumber lain yang dikonfigurasi.

### Actual — Nilai Aktual

Nilai capaian yang dilaporkan untuk Indicator dan Period tertentu.

### Realization — Realisasi

Record atau proses pelaporan Actual pada dimension kinerja atau keuangan.

### Periodic Actual — Realisasi Periodik

Nilai Actual yang terjadi hanya pada satu Period.

### Cumulative Actual — Realisasi Kumulatif

Nilai Actual sejak awal Tahun Anggaran sampai akhir Period terkait.

### Realization Revision — Revisi Realisasi

Urutan perubahan data Realization yang dibuat setelah koreksi atau re-open. Revisi lama tetap dipertahankan untuk histori dan audit.

Dalam antarmuka, istilah **Revisi** hanya dipakai untuk urutan perubahan
Submission/Realisasi. Istilah **Versi** dipakai untuk snapshot atau konfigurasi
domain yang diaudit, seperti Target, Pagu, Threshold, profil instansi, dan template
laporan. Nomor versi teknis untuk optimistic concurrency atau token preview impor
merupakan metadata internal dan tidak ditampilkan kepada user operasional.

### Reconciliation — Rekonsiliasi

Pemeriksaan konsistensi antara nilai periodik, nilai kumulatif, dan revision yang digunakan. Nilai kumulatif harus dapat ditelusuri terhadap nilai periodik penyusunnya atau aturan kalkulasinya.

---

## 7. Deviasi dan Severity

### Target vs Actual

Perbandingan nilai Target dengan Actual dalam Tahun, Period, dimension, tipe nilai, dan scope yang sama.

### Deviation — Deviasi

Selisih aktual terhadap target.

```text
Deviation = Actual - Target
```

Nilai negatif berarti Actual lebih kecil daripada Target. Makna baik atau buruknya tetap mempertimbangkan Performance Direction.

### Deviation Percentage — Persentase Deviasi

Deviasi relatif terhadap Target.

```text
Deviation % = ((Actual - Target) / ABS(Target)) × 100%
```

Formula hanya digunakan jika `Target != 0`. Jika Target sama dengan nol, persentase ditampilkan sebagai `N/A` dan Deviation absolut tetap ditampilkan.

### Performance Gap

Nilai terarah yang menunjukkan jarak performa terhadap kondisi yang diharapkan. Berbeda dari Deviation dasar karena Performance Gap memperhitungkan Performance Direction.

### Severity

Klasifikasi tingkat perhatian berdasarkan Performance Gap dan threshold yang berlaku.

Default baseline:

| Severity | Performance Gap |
|---|---:|
| `ON_TRACK` | `>= 0%` |
| `WARNING` | `>= -10%` dan `< 0%` |
| `CRITICAL` | `< -10%` |

Threshold dapat dikonfigurasi per deployment, dimension, atau Indicator. Konfigurasi paling spesifik berlaku.

### Major Deviation

Monitoring Item dengan deviasi atau Severity yang memerlukan perhatian pimpinan. Kriteria pemilihannya mengikuti threshold dan filter dashboard.

### N/A — Not Available/Not Applicable

Penanda bahwa nilai tidak tersedia atau perhitungan tidak dapat diterapkan, misalnya Deviation Percentage ketika Target sama dengan nol. `N/A` tidak boleh secara otomatis dianggap nol.

---

## 8. Pelaporan dan Workflow

### Submission

Paket Realization untuk Monitoring Item dan Period yang dikirim Satker/OPD agar dapat direview, diverifikasi, dan disetujui.

### Workflow

Rangkaian status dan transisi yang mengatur lifecycle Submission. Backend hanya mengizinkan transisi yang didefinisikan.

### State Transition — Transisi Status

Perubahan Submission dari satu Workflow Status ke status lain melalui action yang sah, actor berizin, dan precondition yang terpenuhi.

### Draft

Status awal. Data dapat diedit oleh user berizin dan belum masuk antrean review.

### Submitted

Status setelah Satker/OPD mengirim Draft. Data tidak dapat diedit oleh Satker/OPD selama proses review.

### In Review

Status ketika Pimpinan sedang memeriksa Submission.

### Revision Requested

Status ketika Pimpinan meminta perbaikan. Alasan revisi wajib dicatat dan Satker/OPD dapat membuat perubahan.

### Resubmitted

Status setelah Satker/OPD mengirim kembali data yang telah diperbaiki.

### Verified

Status final setelah Pimpinan menyatakan data telah diperiksa, diterima, dan sah sebagai data resmi. Submission Verified langsung read-only dan dapat digunakan dalam Official Report.

### Submit

Action mengubah status `Draft` menjadi `Submitted` setelah seluruh validasi berhasil.

### Start Review

Action Pimpinan untuk memulai pemeriksaan dan mengubah `Submitted` atau `Resubmitted` menjadi `In Review`.

### Request Revision

Action Pimpinan untuk mengembalikan `In Review` menjadi `Revision Requested`. Review comment atau reason wajib diisi.

### Resubmit

Action Satker/OPD untuk mengirim revision yang telah diperbaiki dari `Revision Requested` menjadi `Resubmitted`.

### Verify

Action Pimpinan untuk mengubah `In Review` menjadi `Verified`. Verify merupakan keputusan akhir workflow normal, menghasilkan data resmi, dan membuat Submission read-only.

### Re-open

Action berizin untuk membuka Submission `Verified` agar dapat dikoreksi. Re-open mengubah status menjadi `Revision Requested`, wajib memiliki reason, menghasilkan Audit Event, dan membuat Realization Revision baru tanpa menghapus revision resmi sebelumnya.

### Read-only

Kondisi ketika data dapat dilihat tetapi tidak dapat diubah. UI harus menonaktifkan action edit, sedangkan backend tetap wajib menolak mutation yang tidak diizinkan.

### Review Comment — Catatan Review

Catatan Pimpinan mengenai hasil pemeriksaan atau koreksi yang diperlukan.

### Evaluation — Evaluasi

Penilaian terhadap Target, Actual, Deviation, Severity, penyebab, dan tindak lanjut untuk mendukung keputusan.

---

## 9. Dashboard dan Laporan

### Dashboard

Tampilan ringkas dan interaktif yang menyajikan KPI, tren, perbandingan Organization, completeness, Major Deviation, serta Pending Review berdasarkan filter.

### KPI — Key Performance Indicator

Metrik utama yang ditampilkan untuk membantu pengguna memahami kondisi monitoring. Dalam konteks UI, KPI dapat mencakup total pagu, target, actual, deviation, completeness, dan pending review.

### Drill-down

Interaksi dari data agregat menuju rincian Organization, Program, Activity, Subactivity, atau Monitoring Item.

### Filter Context

Kombinasi Tahun, Period, Organization, Program/Activity, status, dimension, dan tipe nilai yang menentukan data dashboard atau laporan.

### Submission Completeness — Kelengkapan Pelaporan

Proporsi Monitoring Item yang telah mencapai status pelaporan tertentu dibandingkan seluruh item wajib pada scope dan Period yang sama. Rumus dan status yang dianggap lengkap harus dinyatakan dalam Reporting Specification.

### Pending Review

Submission yang menunggu tindakan Pimpinan, umumnya berstatus `Submitted` atau `Resubmitted`.

### Work Queue — Antrean Kerja

Daftar item yang membutuhkan tindakan user, seperti Belum Diisi, Draft, Revision Requested, Submitted, atau Pending Review.

### Report Preview — Pratinjau Laporan

Tampilan laporan sebelum export. Preview operasional dapat menyertakan data non-resmi jika status data ditampilkan dengan jelas.

### Official Report — Laporan Resmi

Laporan yang hanya menggunakan snapshot data berstatus `Verified`.

Official Report wajib mencantumkan identitas instansi, periode dan filter, status data, Budget Version, pembuat, serta waktu pembuatan.

### Report Snapshot

Rekaman data dan metadata yang digunakan saat Official Report dibuat. Re-open setelah report dibuat tidak boleh mengubah Report Snapshot lama.

### Export

Proses menghasilkan file laporan, minimal PDF atau Excel, berdasarkan filter dan aturan status data. Export resmi wajib menghasilkan Audit Event.

---

## 10. Audit, Keamanan, dan Integritas

### Audit Trail

Riwayat terstruktur mengenai aksi penting yang dilakukan user atau sistem agar perubahan dapat ditelusuri.

### Audit Event

Satu record kejadian dalam Audit Trail yang minimal memuat actor, action, entity, entity ID, timestamp, organization, previous/new value jika relevan, dan reason.

### Actor

User atau proses sistem yang menjalankan sebuah action.

### Append-only

Sifat data yang hanya mengizinkan penambahan record baru. Audit Event tidak dapat di-update atau dihapus melalui fungsi aplikasi normal.

### Retention

Kebijakan lama penyimpanan data. Default retention Audit Trail adalah tanpa batas selama deployment aktif dan dapat disesuaikan dengan regulasi proyek. Data yang diarsipkan tidak boleh di-overwrite.

### Authentication — Autentikasi

Proses membuktikan identitas user, misalnya menggunakan username/email dan password.

### Authorization — Otorisasi

Proses menentukan apakah user yang telah terautentikasi boleh menjalankan action pada resource dan Organization tertentu.

### Server-side Authorization

Pemeriksaan authorization di backend. Menyembunyikan menu atau tombol pada frontend bukan mekanisme keamanan yang cukup.

### Secure Session

Session login yang dilindungi menggunakan konfigurasi cookie, expiration, dan mekanisme keamanan yang sesuai.

### Optimistic Locking

Mekanisme mencegah perubahan saling menimpa ketika dua user mengedit versi data yang sama. Request perubahan harus ditolak jika version data sudah berubah sejak dibaca.

### Referential Integrity

Jaminan bahwa relasi antar-record valid, misalnya Realization tidak boleh merujuk Indicator, Period, atau Organization yang tidak tersedia.

### Transaction Integrity

Jaminan bahwa serangkaian perubahan terkait disimpan seluruhnya atau dibatalkan seluruhnya jika salah satu langkah gagal.

---

## 11. Konfigurasi dan Deployment

### Deployment

Satu instalasi E-Monev yang berjalan untuk satu Institution induk beserta seluruh Organization di bawahnya.

### Configuration over Customization

Prinsip bahwa perbedaan dasar antar-project diselesaikan melalui konfigurasi, bukan fork atau perubahan source code besar.

Contoh konfigurasi:

- Label Organization.
- Branding.
- Dimension aktif.
- Threshold Severity.
- Period Cycle.
- Organization Type.
- Report header/footer.

### Master Data

Data referensi yang digunakan lintas transaksi, seperti Program, Activity, Subactivity, Indicator, Unit of Measure, Funding Source, dan reference status.

### Active/Inactive

Status ketersediaan master data atau akun. Data Inactive tidak digunakan untuk transaksi baru, tetapi histori lama tetap dipertahankan.

### Soft Delete

Pendekatan menonaktifkan atau menandai record sebagai terhapus tanpa menghilangkan record dan historinya. Penggunaan Soft Delete harus mengikuti kebutuhan audit dan referential integrity.

### Project-specific Extension

Fitur di luar reusable baseline yang hanya diperlukan deployment tertentu, seperti SIPD, SIRUP, SP2D, e-SAKIP, GIS, kontrak, atau laporan regulasi khusus.

---

## 12. Singkatan

| Singkatan | Kepanjangan | Arti dalam Product |
|---|---|---|
| E-Monev | Electronic Monitoring and Evaluation | Sistem monitoring dan evaluasi elektronik |
| OPD | Organisasi Perangkat Daerah | Label Organization pada pemerintah daerah |
| Satker | Satuan Kerja | Label Organization pada instansi tertentu |
| KPI | Key Performance Indicator | Metrik utama untuk monitoring |
| RBAC | Role-Based Access Control | Kontrol akses berdasarkan role dan permission |
| PIC | Person in Charge | Penanggung jawab item/program/kegiatan |
| APBD | Anggaran Pendapatan dan Belanja Daerah | Contoh Funding Source |
| APBN | Anggaran Pendapatan dan Belanja Negara | Contoh Funding Source |
| DAK | Dana Alokasi Khusus | Contoh Funding Source atau konteks laporan |
| PDF | Portable Document Format | Format export laporan |
| API | Application Programming Interface | Kontrak komunikasi frontend dan backend |
| NFR | Non-Functional Requirement | Kebutuhan kualitas, keamanan, dan operasional |
| WCAG | Web Content Accessibility Guidelines | Acuan accessibility aplikasi |
| N/A | Not Available/Not Applicable | Nilai tidak tersedia/tidak dapat diterapkan |

---

## 13. Contoh Struktur Istilah

```text
Deployment
└── Institution: Pemerintah Kabupaten Sukamaju
    └── Organization: Dinas PUPR
        └── Program: Penyelenggaraan Jalan
            └── Activity: Pemeliharaan Jalan Kabupaten
                └── Indicator: Panjang jalan yang dipelihara
                    ├── Annual Target: 100 km
                    ├── Periodic Target TW I: 25 km
                    ├── Budget Version V1: Rp20 miliar
                    └── Realization Revision 1
                        ├── Periodic Actual: 20 km
                        ├── Deviation: -5 km
                        ├── Deviation Percentage: -20%
                        ├── Severity: Critical
                        └── Workflow Status: Verified
```

---

## 14. Ketentuan Perubahan Glossary

- Istilah baru harus mempunyai definisi yang tidak tumpang tindih dengan istilah yang sudah ada.
- Perubahan istilah domain harus diperiksa dampaknya terhadap PRD, Business Rules, Workflow, RBAC, database, API, UI, laporan, dan test.
- Perubahan label UI tidak harus mengubah istilah canonical dalam kode.
- Status workflow baru tidak boleh ditambahkan hanya melalui perubahan Glossary; perubahan harus terlebih dahulu disetujui dalam PRD/Design Decision dan Workflow Specification.
- Jika sebuah istilah memiliki arti yang berbeda antar-deployment, gunakan istilah canonical dan sediakan display label configurable.
