# UI/UX Guidelines — E-Monev

**Version:** 1.1  
**Status:** Baseline  
**Applies to:** `apps/frontend`  
**Design source of truth:** `design-system/e-monev/MASTER.md`

## 1. Purpose

Dokumen ini menerjemahkan PRD, workflow, dan RBAC menjadi pedoman antarmuka untuk
E-monev. Arah visualnya ringan, profesional, mudah dipindai, dan tidak menyerupai
landing page pemasaran.

## 2. Required Agent Workflow

Agent yang mengerjakan UI/UX wajib:

1. Membaca `.opencode/skills/ui-ux-pro-max/SKILL.md`.
2. Membaca `design-system/e-monev/MASTER.md`.
3. Memeriksa override halaman di `design-system/e-monev/pages/`.
4. Menjalankan pencarian skill dengan intent yang spesifik jika memerlukan pola,
   chart, aksesibilitas, atau panduan Next.js tambahan.
5. Memvalidasi hasil skill terhadap PRD, workflow, dan RBAC sebelum implementasi.

Rekomendasi hasil pencarian tidak boleh mengganti keputusan eksplisit pada dokumen
ini, khususnya Inter dan palet warna light.

## 3. Visual Direction

- Minimal, bersih, data-first, dan institusional tanpa terlihat kaku.
- Latar aplikasi `#F8FAFC`; permukaan kartu dan tabel `#FFFFFF`.
- Border tipis lebih diutamakan daripada shadow besar.
- Biru dipakai untuk aksi utama dan informasi, bukan sebagai dekorasi masif.
- Teal digunakan secara terbatas sebagai accent.
- Hijau, amber, dan merah hanya digunakan secara semantik.
- Tidak menggunakan gradient, glassmorphism, neon, atau ilustrasi dekoratif yang
  mengganggu data.

## 4. Typography

Semua teks menggunakan **Inter**:

| Usage | Size/Line Height | Weight |
|-------|------------------|--------|
| Page title | 24/32px | 700 |
| Section title | 18/28px | 600 |
| Card title | 16/24px | 600 |
| Body | 14/22px | 400 |
| Label | 14/20px | 500 |
| Table text | 13–14/20px | 400–500 |
| Caption/helper | 12/18px | 400 |
| KPI value | 24–32/36–40px | 700 |

Angka anggaran dan persentase menggunakan `font-variant-numeric: tabular-nums`.
Implementasi Next.js memakai `next/font/google` pada root layout untuk menghindari
layout shift.

## 5. Core Layout

### Authentication and Shell Consistency

- Root `/` berfungsi sebagai auth resolver, bukan dashboard publik atau role simulator.
- Halaman login tidak memakai application shell dan tidak menyediakan pemilih role.
- Role berasal dari akun; ganti role hanya melalui Logout dan login ulang.
- Header tidak menampilkan kontrol “Preview” atau dropdown role.
- Ikon notifikasi pada top bar membuka popover melalui hover, fokus, atau klik.
  Popover menampilkan judul, ringkasan, waktu, dan indikator terbaca yang tidak hanya
  bergantung pada warna; data dapat berupa fixture selama backend belum tersedia.
- Dashboard dan seluruh halaman operasional dalam role yang sama menggunakan sidebar,
  top bar, account menu, gutter, dan responsive behavior yang konsisten.
- Logout harus membersihkan state session sebelum mengarahkan ke `/login`.
- Anonymous redirect ke login serta Forbidden lintas role harus mempunyai pesan yang
  jelas dan mempertahankan fokus keyboard yang benar.

### Desktop

- Sidebar kiri untuk navigasi utama dan dapat diciutkan.
- Top bar menampilkan institution, organization scope, fiscal year, user, dan aksi akun.
- Breadcrumb digunakan pada halaman detail dan form bertingkat.
- Area konten memakai gutter 24–32px dan grid responsif.

### Mobile/Tablet

- Sidebar berubah menjadi drawer.
- Filter kompleks menggunakan sheet/drawer, bukan memenuhi viewport.
- Tabel menampilkan kolom penting dan menyediakan detail row/drawer untuk kolom lain.
- Aksi workflow tetap terlihat tanpa menutupi konten atau fokus keyboard.

## 6. Role-Oriented Experience

### Satker

Prioritaskan monitoring item, pengisian realisasi, bukti, kelengkapan, submit,
revisi, dan riwayat submission.

Checklist yang diterbitkan Pimpinan ditampilkan pada `Checklist Saya` sesuai scope
OPD. UI membedakan status data otomatis (`Belum lengkap`/`Siap dikonfirmasi`) dari
konfirmasi eksplisit Satker. Setiap blocker menyediakan tautan ke field atau form
Monitoring Item terkait; perubahan data membatalkan konfirmasi lama.

### Pimpinan

Prioritaskan overview lintas organization, pengelolaan target/pagu/threshold,
antrean review, deviasi, kelengkapan, evidence, permintaan revisi, verifikasi,
dan laporan resmi.

Pimpinan mengelola definisi checklist per satu OPD dan memantau progresnya. Checklist
yang sudah diterbitkan read-only; koreksi dibuat sebagai Draft baru agar penugasan
yang telah diterima Satker tetap dapat diaudit.

Form tambah Target berlaku untuk Dimension Kinerja dan Keuangan dengan
dependent selection `OPD → Kegiatan → Dimension → Indikator`. Pilihan anak
dinonaktifkan sampai parent dipilih dan di-reset ketika parent atau Dimension
berubah. Horizon Tahunan menyembunyikan Periode dan Value Type; horizon Periode
mewajibkan keduanya. Satuan mengikuti Indicator, sedangkan Pagu aktif dan nominal
ekuivalen hanya ditampilkan sebagai ringkasan untuk Dimension Keuangan. Form wajib
memberikan feedback berhasil atau error setelah submit.

Form penetapan pagu awal memakai dependent selection
`OPD → Program → Kegiatan → Subkegiatan opsional`, kemudian Tahun Anggaran,
Sumber Dana opsional, nominal IDR, tanggal berlaku, dan alasan. Pilihan anak
dinonaktifkan sampai parent dipilih dan di-reset ketika parent berubah. Submit
membuat Budget dan Budget Version 1; kombinasi identitas yang sudah mempunyai pagu
harus diarahkan ke aksi revisi, bukan ditimpa atau dibuat duplikat.

### Admin

Prioritaskan master data, user dan scope, tahun/periode, institution/branding,
impor master data, serta audit. Target, budget version, dan threshold hanya
read-only bila ditampilkan untuk audit; Admin tidak memperoleh aksi mutation.

Pada halaman Master Data, OPD dipilih lebih dahulu sebelum Program, Kegiatan,
Subkegiatan, Tolok Ukur, dan Indikator ditampilkan. Scope OPD aktif harus terlihat, perubahan
OPD harus mereset pilihan induk, dan form hanya menawarkan induk dari OPD yang
sama. Satuan dan Sumber Dana diberi label sebagai referensi global dan tidak
memerlukan pilihan OPD.

Pada halaman Pengguna & Role, pemilih `Scope OPD` hanya ditampilkan ketika role
yang dipilih adalah Satker. Untuk Pimpinan dan Admin, tampilkan informasi read-only
bahwa scope Institution terpasang otomatis; jangan tampilkan pemilih OPD yang dapat
diubah. Pergantian role harus langsung memperbarui field kondisional dan hasil simpan
harus memiliki feedback sukses atau error.

## 7. Workflow Presentation

Status yang boleh ditampilkan hanya:

`DRAFT`, `SUBMITTED`, `IN_REVIEW`, `REVISION_REQUESTED`, `RESUBMITTED`, `VERIFIED`.

- Badge selalu memiliki label teks dan warna semantik dari master design system.
- Aksi utama hanya muncul jika transisi valid dan user mempunyai permission.
- Aksi `request revision`, `verify`, dan `reopen` memerlukan dialog konfirmasi.
- Alasan wajib ditampilkan dan divalidasi bila business rule mewajibkannya.
- Data `VERIFIED` tampil read-only; edit hanya kembali melalui mekanisme reopen.
- Period `CLOSED` memiliki banner yang menjelaskan mengapa aksi dibatasi.

## 8. Forms and Completeness

### Metadata Versi dan Revisi

- `Versi` digunakan untuk snapshot atau konfigurasi domain yang harus dapat
  ditelusuri, yaitu Target, Pagu, Threshold, profil instansi pada halaman edit,
  dan snapshot laporan resmi.
- `Revisi` digunakan untuk urutan perubahan Submission/Realisasi. Jangan memakai
  label `Version` untuk nomor revisi laporan.
- Nomor versi teknis untuk optimistic concurrency, token preview impor, dan
  metadata internal API tidak ditampilkan pada dashboard, daftar monitoring,
  atau identitas submission.
- Metadata versi tidak boleh diulang pada kartu ringkasan bila tidak membantu
  user mengambil keputusan. Detail audit dan riwayat versi tetap
  mempertahankannya.
- Label UI menggunakan bentuk lengkap `Versi 2` atau `Revisi 2`, bukan singkatan
  `v2`, agar maknanya jelas.

- Label selalu terlihat; placeholder bukan pengganti label.
- Field wajib diberi penanda teks, bukan warna saja.
- Validasi ditampilkan dekat field dan ringkasan error difokuskan ketika terdapat
  beberapa error setelah submit.
- Draft dapat disimpan sebelum lengkap sesuai business rule.
- Sebelum submit, tampilkan checklist kelengkapan dan tautkan masalah ke field.
- CTA `Isi realisasi` pada Monitoring Saya membuka daftar pemilihan Monitoring Item
  dalam scope Satker; CTA tidak boleh mengarah ke satu ID item yang di-hardcode.
- Daftar pemilihan hanya memuat item berstatus `DRAFT` atau
  `REVISION_REQUESTED` pada Period `OPEN`. Program, Kegiatan, dan Indikator
  ditampilkan sebagai konteks agar Satker memilih item yang tepat.
- Navigasi kembali dari form realisasi mengarah ke Monitoring Saya dan
  mempertahankan konteks daftar item yang dapat diisi, bukan ke detail item.
- Nilai uang memakai format Rupiah pada tampilan, dengan nilai API sesuai kontrak.
- Upload evidence menampilkan nama, ukuran, tipe, progres, kegagalan, dan opsi hapus.

## 9. Tables, Filters, and Charts

- Header tabel sticky untuk dataset panjang; pagination dan total hasil selalu jelas.
- Filter aktif ditampilkan sebagai ringkasan/chip yang dapat dihapus.
- Empty state membedakan “belum ada data” dari “tidak ada hasil filter”.
- Tabel Riwayat Submission mempertahankan kolom Status dan menampilkan waktu
  perubahan sebagai teks sekunder di bawah badge. Kolom Aktivitas Terakhir tidak
  ditampilkan karena detail aksi tersedia pada timeline halaman detail.
- Loading memakai skeleton yang mengikuti bentuk konten.
- Chart memiliki judul, unit, legenda, tooltip, dan alternatif tabel/ringkasan.
- Grafik tren dashboard Satker memisahkan Kinerja dan Keuangan melalui kontrol
  dimensi, menyediakan filter `Semua program` atau satu Program, dan hanya
  menampilkan dua seri dalam satu waktu: Target serta Realisasi.
- Tren Kinerja lintas Program hanya ditampilkan jika Aggregation Method dan bobotnya
  valid. Tren Keuangan lintas Program dihitung dari total target nominal serta
  realisasi terhadap total Pagu aktif, bukan rata-rata persentase Program.
- Grafik tren menggunakan sumbu persentase yang terlihat, garis Target putus-putus,
  garis Realisasi solid, tooltip berisi deviasi, nilai periode terakhir, dan tabel
  data alternatif yang dapat dibuka dengan keyboard.
- Jangan merata-ratakan indikator tanpa aggregation method eksplisit.
- Warna chart menggunakan seri terbatas dan konsisten.
- Deviasi menampilkan Actual, Target, nilai selisih, arah indikator, dan severity.
- Panel Anggaran pada Detail Monitoring Satker dan Detail Review Pimpinan wajib
  membedakan Pagu dari Target Keuangan. Panel menampilkan Target Keuangan kumulatif,
  Realisasi nominal dan persentase terhadap Pagu, Deviasi `Actual − Target`,
  Performance Gap, serta Severity Keuangan. Target yang belum tersedia ditampilkan
  sebagai `belum ditetapkan`, bukan `0`.
- Halaman Laporan seluruh role tidak menampilkan pemilih jenis laporan. Filter yang
  tersedia hanya Organization dan Periode; preview serta ekspor selalu berupa laporan
  konsolidasi yang mencakup rekap monitoring, realisasi per Organization, target vs
  actual, deviasi, dan kelengkapan laporan.
- Preview PDF menggunakan simulasi halaman A4 dengan nomor halaman dan metadata.
  Preview Excel menggunakan workbook bertab dengan sheet untuk setiap bagian laporan.
  Tombol unduh mengikuti format preview aktif, dan keduanya memakai dataset identik.
- Tabel Organization pada Dashboard Pimpinan tidak menampilkan kolom deviasi.
  Organization Detail menampilkan nilai dan severity deviasi pada setiap baris
  Kegiatan, terpisah dari status workflow, tanpa agregasi pada header Program.

## 10. Components

Komponen minimum baseline:

- Application shell, sidebar, top bar, breadcrumb.
- Page header dan contextual filters.
- KPI card, completeness card, deviation card.
- Data table, status badge, pagination, empty/error/loading state.
- Form controls, period picker, currency dan numeric input.
- File uploader dan evidence preview.
- Confirmation dialog, review panel, audit timeline.
- Toast untuk hasil singkat; error penting tetap hadir di konteks halaman.

Gunakan satu keluarga ikon SVG secara konsisten. Pilihan baseline adalah Phosphor
Icons; icon-only button wajib memiliki accessible name.

## 11. Accessibility and Interaction

- Kontras teks normal minimal 4.5:1.
- Focus ring terlihat dan tidak tertutup sticky header/action bar.
- Seluruh fungsi dapat digunakan dengan keyboard.
- Target interaksi minimal 40px pada desktop dan 44px pada perangkat sentuh.
- Jangan menggunakan warna sebagai satu-satunya pembeda status, deviasi, atau error.
- Hormati `prefers-reduced-motion`.
- Animasi hanya untuk feedback/transisi, 150–200ms; hindari scroll reveal pada
  halaman aplikasi dan dashboard.
- Destructive action tidak boleh menjadi tombol default yang terfokus.

## 12. Responsive Acceptance Checks

Setiap halaman diverifikasi minimal pada lebar 375px, 768px, 1024px, dan 1440px.
Tidak boleh ada horizontal scroll halaman, konten tertutup elemen sticky, teks status
terpotong tanpa akses ke nilai penuh, atau aksi workflow hilang tanpa alternatif.

## 13. Definition of Done

UI dianggap selesai jika:

- Mengikuti master design system dan override halaman yang berlaku.
- Menggunakan Inter dan semantic tokens.
- Role visibility serta organization scope sesuai RBAC.
- Status dan aksi sesuai WORKFLOW.
- Data request/response sesuai `api/openapi.yaml`.
- Loading, empty, error, disabled, read-only, dan success state tersedia.
- Keyboard, focus, contrast, reduced motion, dan responsive checks lulus.
