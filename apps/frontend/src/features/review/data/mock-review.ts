import type { Severity, SubmissionStatus } from "@/features/monitoring/domain/types";

import type { PerformanceDirection, ReviewItem } from "../domain/types";

const fiscalYearId = "30000000-0000-4000-8000-000000000026";
const periodId = "20000000-0000-4000-8000-000000000002";
const organizations = [
  { id: "10000000-0000-4000-8000-000000000001", name: "Dinas Kesehatan", program: "Program Pelayanan Kesehatan" },
  { id: "10000000-0000-4000-8000-000000000002", name: "Dinas Pendidikan", program: "Program Pengelolaan Pendidikan" },
  { id: "10000000-0000-4000-8000-000000000003", name: "Dinas PUPR", program: "Program Penyelenggaraan Jalan" },
  { id: "10000000-0000-4000-8000-000000000004", name: "Dinas Sosial", program: "Program Perlindungan Sosial" },
] as const;

const actions = (status: SubmissionStatus) => status === "SUBMITTED" || status === "RESUBMITTED"
  ? ["START_REVIEW" as const]
  : status === "IN_REVIEW" ? ["REQUEST_REVISION" as const, "VERIFY" as const]
    : status === "VERIFIED" ? ["REOPEN" as const] : [];

function base(index: number, organizationIndex: number, activity: string, status: SubmissionStatus, severity: Severity, direction: PerformanceDirection = "HIGHER_IS_BETTER"): ReviewItem {
  const organization = organizations[organizationIndex];
  const submittedAt = `2026-06-${String(8 + index).padStart(2, "0")}T02:15:00.000Z`;
  const verified = status === "VERIFIED";
  return {
    id: `81000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    code: `MON-2026-${String(70 + index).padStart(3, "0")}`,
    submissionId: `82000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    organizationId: organization.id,
    organization: organization.name,
    fiscalYearId,
    fiscalYear: 2026,
    periodId,
    period: "Triwulan II",
    periodState: "OPEN",
    program: organization.program,
    activity,
    indicator: direction === "LOWER_IS_BETTER" ? "Persentase penerima layanan yang belum tertangani" : "Persentase capaian keluaran kegiatan",
    unit: "%",
    target: direction === "LOWER_IS_BETTER" ? 12 : 75,
    targetAvailable: true,
    actual: direction === "LOWER_IS_BETTER" ? 9 : 71,
    periodicActual: direction === "LOWER_IS_BETTER" ? 4 : 32,
    budget: 1_500_000_000 + index * 375_000_000,
    budgetVersion: 2,
    budgetRealization: 980_000_000 + index * 210_000_000,
    financialTarget: 70,
    status,
    allowedActions: actions(status),
    severity,
    narrative: "Capaian periode berjalan telah dihimpun dari unit pelaksana dan dibandingkan dengan target yang ditetapkan.",
    cause: severity === "ON_TRACK" ? "" : "Keterlambatan pengadaan dan penyesuaian jadwal pelaksanaan di lapangan.",
    followUp: severity === "ON_TRACK" ? "" : "Percepatan pengadaan serta pemantauan mingguan bersama unit pelaksana.",
    evidences: [{ id: `83000000-0000-4000-8000-${String(index).padStart(12, "0")}`, name: `bukti-${index}-tw2.pdf`, size: 640_000 + index * 8_000, type: "application/pdf", status: "UPLOADED" }],
    revisionNumber: status === "RESUBMITTED" ? 2 : 1,
    revisionReason: status === "RESUBMITTED" ? "Perbaiki konsistensi nilai realisasi dan lengkapi bukti dukung." : undefined,
    verifiedBy: verified ? "Arif Pratama" : undefined,
    verifiedAt: verified ? "2026-06-24T04:20:00.000Z" : undefined,
    version: 1,
    updatedAt: submittedAt,
    submittedBy: ["Dewi Anggraini", "Siti Rahma", "Budi Santoso", "Maya Lestari"][organizationIndex],
    submittedAt,
    dueAt: index % 3 === 0 ? "2026-06-25T16:59:59.000Z" : "2026-07-05T16:59:59.000Z",
    completeness: 100,
    performanceDirection: direction,
    canReopen: true,
    officialRevisions: verified ? [{ revisionNumber: 1, actual: direction === "LOWER_IS_BETTER" ? 9 : 71, budgetRealization: 980_000_000 + index * 210_000_000, verifiedBy: "Arif Pratama", verifiedAt: "2026-06-24T04:20:00.000Z", status: "VERIFIED" }] : [],
    history: [
      { id: `84000000-0000-4000-8000-${String(index).padStart(12, "0")}`, action: "SUBMIT", fromStatus: "DRAFT", toStatus: "SUBMITTED", actor: ["Dewi Anggraini", "Siti Rahma", "Budi Santoso", "Maya Lestari"][organizationIndex], occurredAt: submittedAt },
      ...(status === "IN_REVIEW" || verified ? [{ id: `85000000-0000-4000-8000-${String(index).padStart(12, "0")}`, action: "START_REVIEW", fromStatus: "SUBMITTED" as const, toStatus: "IN_REVIEW" as const, actor: "Arif Pratama", occurredAt: "2026-06-22T03:30:00.000Z" }] : []),
      ...(verified ? [{ id: `86000000-0000-4000-8000-${String(index).padStart(12, "0")}`, action: "VERIFY", fromStatus: "IN_REVIEW" as const, toStatus: "VERIFIED" as const, actor: "Arif Pratama", occurredAt: "2026-06-24T04:20:00.000Z" }] : []),
    ],
  };
}

export const reviewFixtures: ReviewItem[] = [
  base(1, 0, "Peningkatan layanan kesehatan dasar", "SUBMITTED", "WARNING"),
  { ...base(2, 1, "Peningkatan mutu pendidikan dasar", "RESUBMITTED", "CRITICAL"), actual: 61, target: 72, revisionNumber: 2 },
  { ...base(3, 2, "Pemeliharaan jalan dan jembatan", "IN_REVIEW", "CRITICAL"), actual: 58, target: 70 },
  base(4, 3, "Perlindungan dan jaminan sosial", "VERIFIED", "ON_TRACK", "LOWER_IS_BETTER"),
  { ...base(5, 0, "Pemenuhan obat dan alat kesehatan", "SUBMITTED", "WARNING"), completeness: 68, narrative: "Data belum lengkap.", evidences: [] },
  { ...base(6, 1, "Rehabilitasi ruang kelas", "IN_REVIEW", "WARNING"), evidences: [] },
  { ...base(7, 2, "Peningkatan sistem drainase", "VERIFIED", "WARNING"), canReopen: false, actual: 66, target: 74 },
  { ...base(8, 3, "Pemutakhiran data terpadu kesejahteraan", "RESUBMITTED", "ON_TRACK", "LOWER_IS_BETTER"), actual: 8, target: 11 },
  { ...base(9, 0, "Pelaporan layanan kesehatan Triwulan I", "SUBMITTED", "WARNING"), period: "Triwulan I", periodState: "CLOSED", periodId: "20000000-0000-4000-8000-000000000001" },
  { ...base(10, 1, "Penyediaan sarana pembelajaran digital", "VERIFIED", "ON_TRACK"), actual: 78, target: 75 },
  { ...base(11, 2, "Pembangunan jaringan air minum", "DRAFT", "WARNING"), allowedActions: [] },
  { ...base(12, 3, "Pelayanan rehabilitasi sosial", "SUBMITTED", "ON_TRACK"), actual: 77, target: 75 },
  { ...base(13, 0, "Koordinasi layanan wilayah khusus", "SUBMITTED", "WARNING"), organizationId: "10000000-0000-4000-8000-000000000099", organization: "Unit Wilayah di Luar Scope" },
];
