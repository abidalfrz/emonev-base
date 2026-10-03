# Uji Manual — Full Excel Pipeline

Dokumen ini menguji alur nyata dari workbook Admin sampai laporan berstatus
`VERIFIED`. Gunakan satu workbook baru untuk setiap skenario agar hasil mudah
dilacak.

## 0. Prasyarat state pengujian lokal

Jalankan pipeline dari state bersih agar Monitoring Item dari pengujian sebelumnya
tidak masih berstatus `SUBMITTED`, `IN_REVIEW`, atau `VERIFIED`.

1. Hentikan proses backend.
2. Dari root repository, hapus `apps/backend/data/emonev.db` beserta file
   `apps/backend/data/emonev.db-wal` dan `apps/backend/data/emonev.db-shm` bila ada.
3. Jalankan backend kembali. Seed development akan dibuat ulang.

`DATABASE_PATH=./data/emonev.db` dihitung relatif terhadap working directory
backend. Karena backend dijalankan dari `apps/backend`, menghapus
`./data/emonev.db` di root repository tidak mereset database yang aktif.

## 1. Persiapan

1. Jalankan backend dari `apps/backend` dan frontend dari `apps/frontend` sesuai konfigurasi lokal proyek.
2. Pastikan frontend memakai HTTP API, bukan mock adapter.
3. Gunakan akun demo berikut dengan password `Demo123!`:
   - Admin: `admin@emonev.local`
   - Pimpinan: `pimpinan@emonev.local`
   - Satker Dinas Kesehatan: `satker@emonev.local`
4. Login Admin, buka **Impor Data**, lalu unduh template resmi. Jangan memakai salinan lama karena `_record_id` dan `_row_version` merupakan snapshot data aktif.

## 2. Siapkan data uji di Excel

Jangan mengubah kolom abu-abu `_record_id` dan `_row_version` pada baris yang sudah
ada. Tambahkan baris berikut pada sheet terkait. Nilai uang ditulis sebagai angka
tanpa pemisah ribuan.

### Target

| Kolom | Nilai |
|---|---|
| organization_code | `OPD-001` |
| indicator_code | `IK-001` |
| fiscal_year | `2026` |
| target_horizon | `PERIOD` |
| period_code | `Q2` |
| dimension | `PERFORMANCE` |
| value_type | `PERIODIC` |
| value | `80` |
| status | `ACTIVE` |

### Checklist

| Kolom | Nilai |
|---|---|
| checklist_code | `CHK-MANUAL-001` |
| title | `Checklist uji pipeline penuh` |
| organization_code | `OPD-001` |
| fiscal_year | `2026` |
| period_code | `Q2` |
| due_at | `2026-12-31` |
| status | `DRAFT` |

### Checklist_Item

| Kolom | Nilai |
|---|---|
| checklist_code | `CHK-MANUAL-001` |
| checklist_item_code | `ITEM-MANUAL-001` |
| activity_code | `1.02.01.2.01` |
| subactivity_code | `1.02.01.2.01.01` |
| indicator_code | `IK-001` |
| financial_indicator_code | `IK-FIN-001` |
| required | `TRUE` |
| require_performance | `TRUE` |
| require_financial | `TRUE` |
| require_hps | `TRUE` |
| require_offers | `TRUE` |
| require_evidence | `FALSE` |

### Paket

| Kolom | Nilai |
|---|---|
| checklist_code | `CHK-MANUAL-001` |
| checklist_item_code | `ITEM-MANUAL-001` |
| package_code | `PKG-MANUAL-001` |
| package_name | `Paket uji pipeline` |
| subactivity_code | `1.02.01.2.01.01` |
| hps_idr | `1000000000` |
| status | `ACTIVE` |

### Penawaran

| Kolom | Nilai |
|---|---|
| package_code | `PKG-MANUAL-001` |
| offer_code | `OFF-MANUAL-001` |
| vendor_name | `PT Uji Manual` |
| amount_idr | `900000000` |
| selected | `TRUE` |
| warning | kosongkan |
| status | `ACTIVE` |

### Realisasi

Buat dua baris dengan referensi Checklist yang sama.

| realization_code | checklist_code | checklist_item_code | indicator_code | period_code | dimension | value_type | actual_value | status |
|---|---|---|---|---|---|---|---:|---|
| `REAL-MANUAL-001` | `CHK-MANUAL-001` | `ITEM-MANUAL-001` | `IK-001` | `Q2` | `PERFORMANCE` | `PERIODIC` | `75` | `DRAFT` |
| `REAL-MANUAL-001` | `CHK-MANUAL-001` | `ITEM-MANUAL-001` | `IK-FIN-001` | `Q2` | `FINANCIAL` | `CUMULATIVE` | `500000000` | `DRAFT` |

Isi `notes` bila diperlukan. `cause` dan `follow_up_plan` boleh kosong untuk data
uji ini. Biarkan `Evidence_Meta` kosong karena `require_evidence` diset `FALSE`.

### Pemeriksaan wajib sebelum upload

Pastikan workbook yang disimpan benar-benar mempunyai baris data berikut, bukan
hanya header tabel:

| Sheet | Minimum baris data untuk skenario penuh |
|---|---:|
| Target | 1 |
| Checklist | 1 |
| Checklist_Item | 1 |
| Paket | 1 |
| Penawaran | 1 |
| Realisasi | 2 |

Jika `Checklist` dan `Checklist_Item` kosong, workbook hanya memproses data
perencanaan dan tidak membuat penugasan impor untuk Satker. Jika seluruh sheet
operasional kosong, section Satker diperlakukan sebagai tidak memiliki data dan
tidak boleh tampil sebagai tahap yang masih menunggu.

Regression test yang mengunduh template resmi, mengisi seluruh baris di atas, dan
menjalankan pipeline dapat dijalankan dari `apps/backend`:

```bash
go test ./internal/httpapi -run 'TestManualFullExcelPipeline|TestPlanningOnlyWorkbook' -count=1
```

## 3. Admin — upload dan konfirmasi

1. Login sebagai Admin dan buka `/admin/imports`.
2. Upload workbook sebagai **Full Workbook**.
3. Pastikan preview menampilkan semua section dan `errorRows = 0`.
4. Klik konfirmasi import.

Hasil yang diharapkan:

- Status job menjadi `AWAITING_APPROVAL`.
- Section `Struktur`, `Tolok_Ukur`, dan `Indikator` berstatus selesai.
- Section Pimpinan dan Satker masih menunggu.
- Master Data baru, bila ditambahkan pada workbook, sudah tersedia setelah konfirmasi Admin.

## 4. Pimpinan — proses data perencanaan

1. Login sebagai Pimpinan dan buka `/pimpinan/imports`.
2. Cari file yang baru diunggah, lalu klik **Proses data perencanaan**.
3. Buka **Target & Anggaran** dan **Checklist Monitoring**.

Hasil yang diharapkan:

- Target `IK-001` periode Q2 bernilai `80` tersedia.
- Pagu workbook menjadi versi aktif (bila baris Pagu diubah).
- Checklist `CHK-MANUAL-001` terbentuk sebagai `DRAFT` dengan satu butir.
- Monitoring Item untuk `OPD-001`, Q2, dan `IK-001` terbentuk/terhubung.
- Job diteruskan hanya ke Satker dengan scope `OPD-001`.

## 5. Satker — proses data operasional

1. Login sebagai Satker dan buka `/satker/imports`.
2. Klik **Proses data operasional** pada job yang sama.
3. Buka **Monitoring Saya** dan periksa Monitoring Item terkait.

Hasil yang diharapkan:

- Paket `PKG-MANUAL-001` mempunyai HPS Rp1.000.000.000.
- Penawaran `OFF-MANUAL-001` senilai Rp900.000.000 terpilih.
- Realisasi kinerja bernilai `75` dan Realisasi keuangan Rp500.000.000.
- Status data tetap `DRAFT`; approval import tidak otomatis mengirim laporan.
- Job import menjadi `COMPLETED` setelah seluruh scope Satker selesai.

## 6. Pimpinan menerbitkan Checklist

1. Login kembali sebagai Pimpinan.
2. Buka `/pimpinan/checklists`.
3. Temukan `CHK-MANUAL-001`, periksa butir dan persyaratannya, lalu klik **Publikasikan**.

Hasil yang diharapkan: status Checklist menjadi `PUBLISHED` dan tersedia untuk
Satker Dinas Kesehatan.

## 7. Satker mengonfirmasi dan submit

1. Login sebagai Satker dan buka `/satker/checklists`.
2. Buka `CHK-MANUAL-001`. Semua persyaratan harus berstatus siap.
3. Centang/konfirmasi butir `ITEM-MANUAL-001`.
4. Buka Monitoring Item terkait lalu klik **Submit**.

Hasil yang diharapkan:

- Progress Checklist menjadi `1/1` atau selesai.
- Submission berubah dari `DRAFT` menjadi `SUBMITTED`.
- Data operasional tidak lagi dapat diedit oleh Satker.

## 8. Pimpinan review sampai selesai

1. Login sebagai Pimpinan dan buka `/pimpinan/review`.
2. Buka Submission yang baru masuk dan klik **Mulai review**.
3. Periksa Target `80`, Actual `75`, Pagu/HPS/Penawaran, dan Realisasi keuangan.
4. Klik **Verifikasi**.

Hasil akhir yang diharapkan:

- Status Submission dan Realisasi menjadi `VERIFIED`.
- Item keluar dari antrean aktif dan masuk histori/data resmi.
- Audit Trail mencatat upload/confirm Admin, commit Pimpinan, commit Satker, publikasi Checklist, konfirmasi Satker, submit, start review, dan verify.

## 9. Skenario revisi yang perlu diuji

Ulangi pipeline dengan kode `CHK-MANUAL-002`. Saat status `IN_REVIEW`, pilih
**Minta revisi** alih-alih verifikasi.

1. Pastikan status berubah menjadi `REVISION_REQUESTED` dan konfirmasi Checklist lama dibatalkan.
2. Login Satker, ubah Realisasi, lalu konfirmasi ulang butir Checklist.
3. Klik **Resubmit**; status harus menjadi `RESUBMITTED`.
4. Login Pimpinan, **Mulai review** lalu **Verifikasi**.
5. Status akhir harus kembali `VERIFIED`, dengan histori revisi dan audit tetap tersimpan.

## 10. Uji validasi negatif singkat

- Ubah `hps_idr` melebihi Pagu: approval Satker harus ditolak tanpa commit parsial.
- Isi dua Penawaran dengan `selected = TRUE` pada Paket yang sama: approval Satker harus ditolak.
- Isi Realisasi keuangan melebihi Pagu: approval Satker harus ditolak.
- Ubah `_row_version` pada record lama: upload harus gagal dengan konflik versi.
- Login Satker lain/scope lain: job `OPD-001` tidak boleh muncul atau diproses.
- Klik approval dua kali: data tidak boleh terduplikasi; tahap yang sudah selesai tetap idempoten.
