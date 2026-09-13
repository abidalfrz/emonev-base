# PHASE 6 UI ISSUE LOG

**Review status:** READY FOR REVIEW  
**Open critical/high issues:** 0

| ID | Severity | Temuan | Keputusan | Status |
|---|---|---|---|---|
| UI6-01 | High | Root masih berupa dashboard preview dan dapat mengganti role. | Jadikan `/` resolver sesi dan hapus role switcher. | Resolved |
| UI6-02 | High | Login hanya memilih role tanpa kredensial. | Implementasikan identifier, password, error generik, lupa password, dan helpdesk. | Resolved |
| UI6-03 | High | Empat shell membuat header/navigation tidak konsisten. | Satukan sidebar, topbar, mobile drawer, scope, akun, dan logout dalam `AppShell`. | Resolved |
| UI6-04 | Medium | Dashboard Satker belum mempunyai role landing sendiri. | Tambahkan `/satker` dan jadikan dashboard page content saja. | Resolved |
| UI6-05 | Medium | Logout preview tidak mengarahkan pengguna dan kontrol role terlihat. | Hapus kontrol preview; logout menghapus sesi lalu menuju `/login`. | Resolved |
| UI6-06 | Medium | Protected route menampilkan state lokal tanpa redirect anonymous. | Tambahkan role guard, redirect anonymous, dan Forbidden lintas role. | Resolved |
| UI6-07 | High | Nilai Performance pada dashboard diberi label sebagai dimensi ketiga yang redundan. | Tetapkan baseline dua dimensi: Kinerja (`PERFORMANCE`) dan Keuangan (`FINANCIAL`); hapus dimensi redundan dari UI, fixture, tipe, OpenAPI, dan dokumen. | Resolved |
| UI6-08 | Medium | Grafik tren Satker tidak mempunyai skala, legenda, pemisahan dimensi, atau konteks Program. | Gunakan line chart Target/Realisasi dengan tab Kinerja/Keuangan, filter Program, tooltip deviasi, metode agregasi, dan tabel data alternatif. | Resolved |

Temuan baru selama product-owner review harus ditambahkan dengan severity, owner,
keputusan, dan status sebelum approval.
