# Excel-first E-Monev Pipeline

## Keputusan domain

- Workbook lengkap adalah media input lintas peran. Admin mengunggah dan memvalidasi struktur; Pimpinan menyetujui Target, Pagu, serta Checklist; Satker mengisi paket/HPS, penawaran, Realisasi, dan metadata bukti.
- Hierarki unik adalah `Program -> Kegiatan -> Subkegiatan`. Pagu hanya disimpan pada Subkegiatan. Nilai Kegiatan dan Program selalu merupakan agregasi child.
- Nomenklatur, tolok ukur, indikator, satuan, Target, dan Actual merupakan entitas/kolom terpisah. Indikator Kinerja dan Keuangan tidak boleh dicampur.
- HPS dan Penawaran adalah kontrol pengadaan, bukan Financial Actual. Financial Actual hanya berasal dari Realisasi pembayaran.
- Setiap impor, revisi, dan pergeseran menghasilkan versi Pagu baru yang mengacu ke versi sebelumnya. Submission menyimpan referensi versi Pagu sehingga laporan lama tidak berubah.

## Kontrak workbook

Template resmi berada di `outputs/e-monev-implementation/e-monev-import-template.xlsx` dan memuat sheet:

1. `Info` dan `Ringkasan` untuk petunjuk serta kontrol total.
2. `Struktur`, `Tolok_Ukur`, `Indikator`, `Target`, dan `Pagu` untuk baseline perencanaan.
3. `Checklist` dan `Checklist_Item` untuk penugasan monitoring.
4. `Paket`, `Penawaran`, `Realisasi`, dan `Evidence_Meta` untuk isian operasional Satker.
5. `Referensi` dan `Validasi` untuk kode referensi, aturan, dan hasil pemeriksaan.

Kode pada setiap sheet adalah business key. Importer wajib melakukan upsert secara idempoten berdasarkan scope organisasi, tahun, dan kode; baris berulang tidak boleh membuat entitas ganda. File hanya boleh dikonfirmasi jika tidak mempunyai blocking error. Warning harus tetap ditampilkan per baris.

## Tahap impor

1. Admin mengunduh template dari `GET /api/v1/admin/import-templates/full`.
2. Admin mengunggah workbook ke `POST /api/v1/admin/imports` sebagai `FULL_WORKBOOK`.
3. Sistem mem-parsing seluruh sheet, memvalidasi referensi silang, duplikasi, tipe data, formula, dan keseimbangan Pagu, lalu menyimpan staging/preview.
4. Admin melihat section, owner role, error, dan warning. Data produksi belum berubah.
5. Admin mengonfirmasi bagian struktur. Pimpinan dan Satker menyetujui bagian yang menjadi kewenangannya melalui endpoint approval.
6. Commit final berjalan dalam satu transaksi, membuat version/audit event, dan tidak menimpa histori.

## Invariant transaksi

- `HPS <= Pagu tersedia`.
- Penawaran di atas HPS menghasilkan warning, bukan Financial Actual.
- `Realisasi <= Pagu versi yang direferensikan`.
- Pergeseran sumber dan tujuan harus balance; source-after tidak boleh negatif atau lebih kecil dari Realisasi yang sudah tercatat.
- Preview pergeseran menjadi kedaluwarsa jika salah satu versi Pagu berubah sebelum konfirmasi.
- Review Pimpinan hanya mengubah status. Pimpinan tidak boleh mengedit Actual milik Satker.

## Status worklist

`NOT_STARTED -> DRAFT -> COMPLETE -> SUBMITTED -> REVISION_REQUESTED -> RESUBMITTED -> VERIFIED`.

Transisi submit/resubmit dilakukan Satker; request revision/verify dilakukan Pimpinan. Periode tertutup menolak mutasi kecuali dibuka kembali oleh otoritas yang ditentukan kontrak API.
