import type { ReportJob, ReportSourceRow } from "../domain/types";
export const reportRows: ReportSourceRow[] = [
  { id: "mon-001", organization: "Dinas Kesehatan", activity: "Peningkatan Layanan Kesehatan Dasar", status: "VERIFIED", target: 76, actual: 72, completeness: 100, budgetVersion: 2 },
  { id: "mon-002", organization: "Dinas Pendidikan", activity: "Rehabilitasi Ruang Kelas", status: "IN_REVIEW", target: 65, actual: 61, completeness: 92, budgetVersion: 1 },
  { id: "mon-003", organization: "Dinas PUPR", activity: "Pemeliharaan Jalan Kota", status: "VERIFIED", target: 70, actual: 74, completeness: 100, budgetVersion: 3 },
  { id: "mon-004", organization: "Dinas Sosial", activity: "Perlindungan Sosial Terpadu", status: "REVISION_REQUESTED", target: 80, actual: 67, completeness: 75, budgetVersion: 1 },
];
export const reportJobs: ReportJob[] = [
  { id: "report-satker", requestedByRole: "SATKER", type: "CONSOLIDATED", official: false, format: "EXCEL", status: "COMPLETED", filter: { organization: "Dinas Kesehatan", period: "Triwulan II 2026" }, recordCount: 1, createdAt: "2026-08-30T02:30:00.000Z", snapshot: null },
  { id: "report-ready", requestedByRole: "PIMPINAN", type: "CONSOLIDATED", official: true, format: "PDF", status: "COMPLETED", filter: { organization: "ALL", period: "Triwulan II 2026" }, recordCount: 2, createdAt: "2026-08-30T03:00:00.000Z", snapshot: { sourceIds: ["mon-001", "mon-003"], budgetVersions: [2, 3], generatedAt: "2026-08-30T03:00:00.000Z", generatedBy: "Arif Pratama", role: "PIMPINAN", templateVersion: "official-v1.0", checksum: "sha256:5b9e2c4f0a71" } },
  { id: "report-process", requestedByRole: "ADMIN", type: "CONSOLIDATED", official: false, format: "EXCEL", status: "PROCESSING", filter: { organization: "ALL", period: "Triwulan II 2026" }, recordCount: 4, createdAt: "2026-08-30T03:10:00.000Z", snapshot: null },
  { id: "report-failed", requestedByRole: "PIMPINAN", type: "CONSOLIDATED", official: true, format: "PDF", status: "FAILED", filter: { organization: "Dinas Pendidikan", period: "Triwulan II 2026" }, recordCount: 0, createdAt: "2026-08-29T04:00:00.000Z", snapshot: null, failureReason: "Tidak ada data Verified pada filter ini." },
];
