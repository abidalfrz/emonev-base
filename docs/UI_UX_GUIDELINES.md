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

### Pimpinan

Prioritaskan overview lintas organization, antrean review, deviasi, kelengkapan,
evidence, permintaan revisi, verifikasi, dan laporan resmi.

### Admin

Prioritaskan master data, user dan scope, tahun/periode, target, budget version,
import, konfigurasi threshold, serta audit. Visibilitas aksi harus tetap mengikuti
permission API.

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

- Label selalu terlihat; placeholder bukan pengganti label.
- Field wajib diberi penanda teks, bukan warna saja.
- Validasi ditampilkan dekat field dan ringkasan error difokuskan ketika terdapat
  beberapa error setelah submit.
- Draft dapat disimpan sebelum lengkap sesuai business rule.
- Sebelum submit, tampilkan checklist kelengkapan dan tautkan masalah ke field.
- Nilai uang memakai format Rupiah pada tampilan, dengan nilai API sesuai kontrak.
- Upload evidence menampilkan nama, ukuran, tipe, progres, kegagalan, dan opsi hapus.

## 9. Tables, Filters, and Charts

- Header tabel sticky untuk dataset panjang; pagination dan total hasil selalu jelas.
- Filter aktif ditampilkan sebagai ringkasan/chip yang dapat dihapus.
- Empty state membedakan “belum ada data” dari “tidak ada hasil filter”.
- Loading memakai skeleton yang mengikuti bentuk konten.
- Chart memiliki judul, unit, legenda, tooltip, dan alternatif tabel/ringkasan.
- Jangan merata-ratakan indikator tanpa aggregation method eksplisit.
- Warna chart menggunakan seri terbatas dan konsisten.
- Deviasi menampilkan Actual, Target, nilai selisih, arah indikator, dan severity.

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
