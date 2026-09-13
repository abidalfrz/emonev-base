# FRONTEND PREVIEW — PHASE 1–6

**Product:** Baseline Web E-Monev  
**Scope:** Frontend Foundation, Shared UX/Mock Domain, Satker, Pimpinan, Admin, Reporting, dan Production-like Mock Authentication  
**Status:** Phase 1–5 Completed; Phase 6 Ready for Product Owner Review  
**Completed:** 30 Agustus 2026

## Menjalankan Preview

Dari root repository:

```bash
npm run dev
```

Quality gate lengkap:

```bash
npm run check
```

Preview default tersedia pada `http://localhost:3000` dan memakai
`NEXT_PUBLIC_API_MODE=mock` tanpa backend atau database.

## Route Saat Ini

| Route | Fungsi |
|---|---|
| `/` | Resolver sesi: anonymous ke `/login`, authenticated ke landing role. |
| `/login` | Login username/email dan password; role ditentukan akun dan tidak ada role selector. |
| `/satker` | Dashboard Satker di dalam shared application shell. |
| `/monitoring` | Worklist terpadu Satker untuk pemantauan, pengisian realisasi, Draft, Submit, dan Resubmit. |
| `/monitoring?actionable=1` | Pemilih Monitoring Item yang dapat diisi: hanya Draft/Revision Requested pada Period Open. |
| `/submissions` | Riwayat Submission Satker lintas Monitoring Item. |
| `/monitoring/{monitoringItemId}` | Detail target, actual, deviasi, anggaran, evidence, dan riwayat. |
| `/monitoring/{monitoringItemId}/realisasi` | Simpan Draft, Submit, atau Resubmit sesuai `allowedActions`. |
| `/pimpinan` | Dashboard agregat, KPI, chart accessible, dan perbandingan OPD. |
| `/pimpinan/review` | Antrean Submitted/Resubmitted dan tab Verified. |
| `/pimpinan/review/{monitoringItemId}` | Evaluasi, Start Review, Request Revision, Verify, Re-open, dan timeline. |
| `/pimpinan/organizations` | Daftar Organization dalam effective scope Pimpinan. |
| `/pimpinan/organizations/{organizationId}` | Drill-down Institution → Organization → Program/Kegiatan → Monitoring Item. |
| `/pimpinan/planning` | Pimpinan menetapkan Target dan pagu awal, membuat revisi pagu, serta mengatur severity threshold sesuai scope. |
| `/admin` | Ringkasan konfigurasi dan aktivitas audit terbaru. |
| `/admin/institution` | Profil instansi serta header/footer laporan. |
| `/admin/organizations` | Hierarki Organization dan aktivasi/nonaktivasi. |
| `/admin/users` | Penetapan role dan Organization Scope pengguna. |
| `/admin/periods` | Tahun anggaran, buka/tutup, dan re-open periode dengan alasan. |
| `/admin/master-data` | Program, Kegiatan, Subkegiatan, Indikator, Satuan, dan Sumber Dana. |
| `/admin/imports` | Upload metadata, validasi, preview error, dan konfirmasi impor. |
| `/admin/audit` | Filter dan detail audit event append-only. |
| `/reports` | Modul laporan role-aware: scope Satker, laporan resmi Pimpinan, dan laporan administratif. |

## Routing dan Authentication Phase 6

| Route | Perilaku |
|---|---|
| `/` | Auth resolver: anonymous ke `/login`; authenticated ke landing role. |
| `/login` | Form username/email dan password berbasis mock auth adapter; tanpa role selector. |
| `/satker` | Dashboard Satker di dalam shared application shell. |
| `/pimpinan` | Dashboard Pimpinan di dalam shared application shell. |
| `/admin` | Dashboard Admin di dalam shared application shell. |

Role switcher pada Dashboard/header telah dihapus. Pergantian role dilakukan dengan Logout,
kembali ke `/login`, lalu masuk memakai akun demo lain. Route `/monitoring`,
`/submissions`, `/reports`, `/pimpinan/*`, dan `/admin/*` tetap dipertahankan dengan
UX guard sesuai role. Mock repository dan adapter tetap tersedia untuk local/test;
yang dihilangkan adalah mode preview yang terlihat oleh reviewer.

### Akun Demo Lokal

| Role | Email/username | Password | Landing |
|---|---|---|---|
| Satker | `satker@emonev.local` | `Demo123!` | `/satker` |
| Pimpinan | `pimpinan@emonev.local` | `Demo123!` | `/pimpinan` |
| Admin | `admin@emonev.local` | `Demo123!` | `/admin` |

Kredensial dan persistence `localStorage` tersebut hanya mock lokal, bukan mekanisme
keamanan atau session produksi. Logout menghapus state ini sebelum kembali ke `/login`.

## Skenario Deterministik Satker

| Kode | Skenario |
|---|---|
| `MON-2026-052` | Draft belum lengkap dan validation error. |
| `MON-2026-058` | Draft lengkap dan siap `DRAFT → SUBMITTED`. |
| `MON-2026-041` | Submitted read-only. |
| `MON-2026-039` | In Review read-only. |
| `MON-2026-044` | Revision reason, edit, dan `REVISION_REQUESTED → RESUBMITTED`. |
| `MON-2026-035` | Resubmitted read-only. |
| `MON-2026-047` | Verified, official marker, verified actor/time, dan history. |
| `MON-2026-021` | Period `CLOSED` dan seluruh mutation ditolak. |
| `MON-2026-061` | `TARGET_NOT_FOUND`; target dan deviasi ditampilkan `N/A`. |

State tambahan:

- Tombol `Isi realisasi` membuka `/monitoring?actionable=1`, bukan satu item
  tertentu. Satker memilih Monitoring Item berdasarkan konteks Program, Kegiatan,
  dan Indikator sebelum membuka form.
- Tombol kembali dari form mengarah ke daftar item yang dapat diisi pada
  Monitoring Saya. URL form yang dibuka langsung tetap aman dan menampilkan
  mode read-only bila status item sudah tidak dapat diedit.
- Empty hasil filter: gunakan pencarian yang tidak cocok.
- Empty dataset: `/monitoring?scenario=empty`.
- API-style error: `/monitoring?scenario=error`.
- Evidence gagal: pilih file lebih dari 10 MB atau nama file yang mengandung `gagal`.
- Forbidden: login sebagai Pimpinan/Admin lalu akses langsung route Satker.
- Unauthorized/session expiry: logout atau jalankan skenario expiry dari test harness;
  kontrol expiry tidak ditampilkan pada header reviewer.
- Riwayat Submission: `/submissions`; Draft yang belum pernah dikirim tidak masuk daftar.
- Dashboard Satker menyediakan tren kumulatif Kinerja dan Keuangan dengan filter
  Program. Mode `Semua program` memakai agregasi eksplisit, sedangkan grafik
  menampilkan skala, legenda, tooltip deviasi, nilai akhir, serta tabel data
  alternatif.
- Empty/error riwayat: `/submissions?scenario=empty` dan `/submissions?scenario=error`.

## Skenario Deterministik Pimpinan

Masuk sebagai role Pimpinan, lalu buka `/pimpinan/review`. Tautan skenario juga
tersedia di bawah antrean.

| Route/Kode | Skenario |
|---|---|
| `/pimpinan/review` | Queue padat lintas OPD. |
| `/pimpinan/review?scenario=empty` | Queue kosong. |
| `/pimpinan/review?scenario=error` | Load error dengan retry/reset. |
| `MON-2026-071` | Happy path `SUBMITTED → IN_REVIEW → VERIFIED → REOPEN`; revision resmi lama tetap immutable. |
| `MON-2026-072` | Resubmitted dan deviasi negatif. |
| `MON-2026-075` | Submission tidak lengkap. |
| `MON-2026-076` | Evidence unavailable. |
| `MON-2026-073?scenario=stale` | Version lama dan `CONCURRENCY_CONFLICT`. |
| `MON-2026-077` | Verified tetapi tidak memiliki capability re-open. |
| `MON-2026-079` | Period `CLOSED`; semua mutation ditolak. |
| `MON-2026-083` | Resource di luar Organization Scope Pimpinan. |

Dashboard menghitung capaian kinerja sebagai indeks terhadap target yang dinormalisasi
menurut `performanceDirection`, kemudian ditimbang dengan pagu. Actual indikator
yang berbeda tidak dirata-ratakan secara langsung.

## Implementasi Kontrak dan State

- Component mengakses `MonitoringRepository`, bukan fixture atau `fetch` langsung.
- Halaman Pimpinan mengakses `ReviewRepository`; mock dan HTTP adapter memakai
  command endpoint OpenAPI `start-review`, `request-revision`, `verify`, dan `reopen`.
- `MockMonitoringRepository` dan `HttpMonitoringRepository` mempunyai interface yang sama.
- Draft request memakai tipe generated OpenAPI `RealizationDraftRequest`.
- Role, status, period state, severity, dan allowed action diturunkan dari tipe OpenAPI.
- Mock mutation disimpan pada local storage development agar konsisten antar-navigation.
- Tombol workflow berasal dari `allowedActions`; policy mock tetap memvalidasi role/scope,
  status, period, target, kelengkapan, dan concurrency version.
- Mode HTTP dipilih dengan `NEXT_PUBLIC_API_MODE=http` tanpa mengubah component.
- Evidence API belum terdapat pada kontrak OpenAPI; HTTP adapter menolak operasi tersebut
  secara eksplisit sampai kontrak ditambahkan pada phase integrasi.

## Skenario Pimpinan, Admin, dan Reporting

- `/pimpinan/planning` menyediakan perubahan Target dengan version/reason,
  penetapan pagu awal per Kegiatan/Subkegiatan sebagai Budget Version 1, revisi
  pagu append-only, serta Threshold dengan version, tanggal berlaku, dan alasan.
- Seluruh mutation planning dilakukan sebagai Pimpinan dan dibatasi Organization Scope.

- Route `/admin/*` hanya terbuka untuk role Admin; Admin tidak memperoleh aksi edit
  Target, pagu, threshold, Actual, review, revision, verify, atau re-open submission.
- Root Institution tidak dapat dinonaktifkan, sedangkan Organization turunan tetap
  mempertahankan histori ketika dinonaktifkan.
- Re-open Period memerlukan alasan; event baru ditambahkan ke audit trail.
- Revisi pagu oleh Pimpinan selalu membuat `versionNumber` baru dan menjaga seluruh versi lama.
- Import mendukung CSV/XLSX dengan dua skenario preview: default memuat baris valid,
  error, dan duplikat; opsi simulasi bersih memungkinkan konfirmasi berhasil.
- Audit menyediakan filter, event detail, previous/new value, reason, dan request ID
  tanpa aksi ubah/hapus.
- `/reports` dapat dibuka semua role, tetapi role Satker hanya melihat Organization
  Scope Dinas Kesehatan dan tidak melihat pilihan mode laporan resmi.
- Pimpinan dapat memakai scope lintas OPD dan membuat laporan resmi dari data `VERIFIED`.
- Admin dapat membuat laporan resmi ketika capability administratif aktif; preview
  menampilkan indikator bahwa capability tersebut sedang aktif.
- Riwayat job laporan dipisahkan berdasarkan ruang kerja role pembuat.
- Riwayat job memperlihatkan processing, failed, dan completed/ready. Download file
  final tetap simulasi sampai generator backend tersedia.

## Quality Evidence

- Root command untuk dev, lint, typecheck, test, build, dan check tersedia.
- ESLint, TypeScript, unit/component test, dan production build lulus.
- Test mencakup enam status, RBAC tiga role, Organization Scope, adapter
  selection, completeness, seluruh transition Pimpinan, required reason/confirmation,
  reopen revision history, concurrency, Period Closed, versioning pagu, cycle hierarchy,
  import eligibility, report scope isolation, official-report eligibility, riwayat
  Submission Satker, formatting Indonesia, dan shell.
- Browser preview diverifikasi pada 375px, 768px, 1024px, dan 1440px.
- Inter, light semantic tokens, Phosphor icons, visible status labels, focus state,
  error summary, skip link, dan reduced-motion rules digunakan.

## Batas Phase 1–6

- Backend, PostgreSQL, object storage nyata, dan session server belum dibuat.
- Upload evidence hanya metadata preview; file tidak dikirim atau disimpan.
- Authorization frontend adalah UX guard; backend tetap menjadi otoritas pada phase 7–9.
- Import hanya memproses metadata dan fixture preview; file belum dikirim ke server.
- PDF/Excel serta checksum snapshot adalah preview perilaku; binary final dibuat pada
  Phase 9 setelah API, worker, dan object storage tersedia.
- Login masih memakai mock adapter dan `localStorage`; cookie session, rate limit,
  password policy, CSRF, reset password nyata, serta identity API baru dibuat pada
  phase backend/integrasi.
- Tautan Lupa Password dan helpdesk memakai `mailto:` lokal sampai service identity
  dan kanal dukungan resmi tersedia.
