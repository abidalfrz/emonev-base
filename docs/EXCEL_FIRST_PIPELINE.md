# Excel-first E-Monev Pipeline

## Keputusan domain

- Workbook lengkap adalah media input lintas peran. Admin mengunggah dan memvalidasi struktur; Pimpinan menyetujui Target, Pagu, serta Checklist; Satker mengisi paket/HPS, penawaran, Realisasi, dan metadata bukti.
- Hierarki unik adalah `Program -> Kegiatan -> Subkegiatan`. Pagu hanya disimpan pada Subkegiatan. Nilai Kegiatan dan Program selalu merupakan agregasi child.
- Nomenklatur, tolok ukur, indikator, satuan, Target, dan Actual merupakan entitas/kolom terpisah. Indikator Kinerja dan Keuangan tidak boleh dicampur.
- HPS dan Penawaran adalah kontrol pengadaan, bukan Financial Actual. Financial Actual hanya berasal dari Realisasi pembayaran.
- Setiap impor, revisi, dan pergeseran menghasilkan versi Pagu baru yang mengacu ke versi sebelumnya. Submission menyimpan referensi versi Pagu sehingga laporan lama tidak berubah.

## Kontrak workbook

Template resmi diunduh melalui API sebagai snapshot data aktif. File
`outputs/e-monev-implementation/e-monev-import-template.xlsx` hanya menjadi dasar
tata letak, style, dan validasi workbook. Snapshot memuat sheet:

1. `Info` dan `Ringkasan` untuk petunjuk serta kontrol total.
2. `Struktur`, `Tolok_Ukur`, `Indikator`, `Target`, dan `Pagu` untuk baseline perencanaan.
3. `Checklist` dan `Checklist_Item` untuk penugasan monitoring.
4. `Paket`, `Penawaran`, `Realisasi`, dan `Evidence_Meta` untuk isian operasional Satker.

Checklist yang disetujui Pimpinan diterbitkan untuk tepat satu OPD dan setiap
`Checklist_Item` ditautkan ke Monitoring Item pada tahun/periode yang sama. Satker
mengonfirmasi butir setelah seluruh persyaratan terpilih tervalidasi; perubahan data
operasional membatalkan konfirmasi agar tidak ada centang yang terlepas dari bukti.
5. `Referensi` dan `Validasi` untuk kode referensi, aturan, dan hasil pemeriksaan.

Kode pada setiap sheet adalah business key. `Checklist_Item` memakai
`checklist_item_code`; `Paket` dan `Realisasi` mereferensikannya bersama
`checklist_code`, sehingga pengguna tidak perlu mengetahui UUID internal. Importer
wajib melakukan upsert secara idempoten berdasarkan scope organisasi, tahun, dan
kode; baris berulang tidak boleh membuat entitas ganda. File hanya boleh
dikonfirmasi jika tidak mempunyai blocking error. Warning harus tetap ditampilkan
per baris.

Kolom `_record_id` dan `_row_version` diisi oleh backend saat download. Workbook
yang diunggah setelah versi record berubah wajib ditolak dan pengguna harus
mengunduh snapshot baru.

## Tahap impor

1. Admin mengunduh template dari `GET /api/v1/admin/import-templates/full`.
2. Admin mengunggah workbook ke `POST /api/v1/admin/imports` sebagai `FULL_WORKBOOK`.
3. Sistem mem-parsing seluruh sheet, memvalidasi referensi silang, duplikasi, tipe data, formula, dan keseimbangan Pagu, lalu menyimpan staging/preview.
4. Admin melihat section, owner role, error, dan warning. Data produksi belum berubah.
5. Admin mengonfirmasi bagian struktur; Program hingga Indikator langsung dikomit ke Master Data.
6. Pimpinan membuka antrean `/pimpinan/imports` dan menyetujui bagian perencanaan. Sistem meng-upsert Target dan versi Pagu, lalu membuat Checklist Draft, Checklist Item, serta Monitoring Item.
7. Setiap Satker yang tercakup membuka `/satker/imports` dan menerima bagian OPD-nya. Sistem meng-upsert Paket/HPS, Penawaran, Realisasi Draft, serta metadata Evidence dengan status `PENDING_UPLOAD`.
8. Job menjadi `COMPLETED` hanya setelah seluruh scope Satker yang ditugaskan selesai. Jika workbook tidak mempunyai penugasan atau baris operasional Satker, section Satker diselesaikan sebagai no-op dan job tidak ditampilkan pada antrean Satker. Setiap commit berjalan transaksional, membuat audit event, dan tidak menimpa histori.
9. Pimpinan menerbitkan Checklist; Satker melengkapi file Evidence bila diwajibkan, mengonfirmasi setiap butir, lalu mengirim Submission. Pimpinan memulai review dan memverifikasi sampai status `VERIFIED`.

## Invariant transaksi

- `HPS <= Pagu tersedia`.
- HPS dibandingkan dengan Pagu aktif, bukan Pagu dikurangi Realisasi; HPS dan
  Realisasi adalah kontrol yang berbeda.
- Penawaran di atas HPS menghasilkan warning, bukan Financial Actual.
- `Realisasi <= Pagu versi yang direferensikan`.
- Pergeseran sumber dan tujuan harus balance; source-after tidak boleh negatif atau lebih kecil dari Realisasi yang sudah tercatat.
- Preview pergeseran menjadi kedaluwarsa jika salah satu versi Pagu berubah sebelum konfirmasi.
- Review Pimpinan hanya mengubah status. Pimpinan tidak boleh mengedit Actual milik Satker.
- Import operasional identik tidak menaikkan versi. Perubahan hanya dapat dikomit
  pada status `DRAFT` atau `REVISION_REQUESTED` dan membatalkan konfirmasi
  Checklist lama.

## Status worklist

`NOT_STARTED -> DRAFT -> COMPLETE -> SUBMITTED -> REVISION_REQUESTED -> RESUBMITTED -> VERIFIED`.

Transisi submit/resubmit dilakukan Satker; request revision/verify dilakukan Pimpinan. Periode tertutup menolak mutasi kecuali dibuka kembali oleh otoritas yang ditentukan kontrak API.
