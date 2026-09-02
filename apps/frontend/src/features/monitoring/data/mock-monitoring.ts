import { SATKER_SCOPE_ID } from "@/features/monitoring/domain/policy";
import type { MonitoringItem, Severity, SubmissionStatus, WorkflowHistoryEntry } from "@/features/monitoring/domain/types";

const periodId = "20000000-0000-4000-8000-000000000002";
const closedPeriodId = "20000000-0000-4000-8000-000000000001";
const fiscalYearId = "30000000-0000-4000-8000-000000000026";

function history(index: number, status: SubmissionStatus): WorkflowHistoryEntry[] {
  const entry = (step: number, action: string, fromStatus: SubmissionStatus | null, toStatus: SubmissionStatus, actor: string): WorkflowHistoryEntry => ({ id: `70000000-0000-4000-8000-${String(index * 10 + step).padStart(12, "0")}`, action, fromStatus, toStatus, actor, occurredAt: `2026-06-${String(10 + step).padStart(2, "0")}T03:00:00.000Z` });
  const events = [entry(0, "CREATE_DRAFT", null, "DRAFT", "Dewi Anggraini")];
  if (status === "DRAFT") return events;
  events.push(entry(1, "SUBMIT", "DRAFT", "SUBMITTED", "Dewi Anggraini"));
  if (status === "SUBMITTED") return events;
  events.push(entry(2, "START_REVIEW", "SUBMITTED", "IN_REVIEW", "Arif Pratama"));
  if (status === "IN_REVIEW") return events;
  if (status === "VERIFIED") return [...events, entry(3, "VERIFY", "IN_REVIEW", "VERIFIED", "Arif Pratama")];
  events.push({ ...entry(3, "REQUEST_REVISION", "IN_REVIEW", "REVISION_REQUESTED", "Arif Pratama"), reason: "Lengkapi bukti dukung dan perbarui narasi capaian." });
  if (status === "REVISION_REQUESTED") return events;
  return [...events, entry(4, "RESUBMIT", "REVISION_REQUESTED", "RESUBMITTED", "Dewi Anggraini")];
}

const base = (index: number, code: string, activity: string, status: SubmissionStatus, severity: Severity): MonitoringItem => ({
  id: `40000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
  code,
  submissionId: `50000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
  organizationId: SATKER_SCOPE_ID,
  organization: "Dinas Kesehatan",
  fiscalYearId,
  fiscalYear: 2026,
  periodId,
  period: "Triwulan II",
  periodState: "OPEN",
  program: "Program Pemenuhan Upaya Kesehatan Perorangan dan Masyarakat",
  activity,
  indicator: "Persentase fasilitas kesehatan memenuhi standar pelayanan",
  unit: "%",
  performanceDirection: "HIGHER_IS_BETTER",
  target: 76,
  targetAvailable: true,
  actual: 72,
  periodicActual: 34,
  budget: 4_850_000_000,
  budgetVersion: 2,
  budgetRealization: 3_210_000_000,
  financialTarget: 70,
  status,
  allowedActions: status === "DRAFT" ? ["SUBMIT"] : status === "REVISION_REQUESTED" ? ["RESUBMIT"] : [],
  severity,
  narrative: "Pelaksanaan berjalan sesuai jadwal dengan penyesuaian distribusi sumber daya pada unit sasaran.",
  cause: severity === "ON_TRACK" ? "" : "Sebagian kebutuhan operasional belum tersedia sesuai jadwal pelaksanaan.",
  followUp: severity === "ON_TRACK" ? "" : "Redistribusi sumber daya dan percepatan penyelesaian dijadwalkan pada Juli 2026.",
  evidences: [{ id: `60000000-0000-4000-8000-${String(index).padStart(12, "0")}`, name: "rekap-realisasi-tw2.pdf", size: 824_000, type: "application/pdf", status: "UPLOADED" }],
  revisionNumber: 1,
  version: 1,
  updatedAt: "2026-06-18T02:42:00.000Z",
  history: history(index, status),
});

export const monitoringFixtures: MonitoringItem[] = [
  base(1, "MON-2026-041", "Peningkatan Layanan Kesehatan Dasar", "SUBMITTED", "WARNING"),
  { ...base(2, "MON-2026-052", "Pelatihan Tenaga Kesehatan Puskesmas", "DRAFT", "CRITICAL"), target: 65, actual: 48, periodicActual: 21, budget: 1_280_000_000, budgetRealization: 620_000_000, narrative: "", cause: "", followUp: "", evidences: [] },
  { ...base(3, "MON-2026-047", "Pengendalian Penyakit Menular", "VERIFIED", "ON_TRACK"), target: 70, actual: 70, periodicActual: 31, verifiedBy: "Arif Pratama", verifiedAt: "2026-06-17T06:25:00.000Z", history: [
    { id: "70000000-0000-4000-8000-000000000031", action: "SUBMIT", fromStatus: "DRAFT", toStatus: "SUBMITTED", actor: "Dewi Anggraini", occurredAt: "2026-06-15T02:00:00.000Z" },
    { id: "70000000-0000-4000-8000-000000000032", action: "START_REVIEW", fromStatus: "SUBMITTED", toStatus: "IN_REVIEW", actor: "Arif Pratama", occurredAt: "2026-06-16T02:00:00.000Z" },
    { id: "70000000-0000-4000-8000-000000000033", action: "VERIFY", fromStatus: "IN_REVIEW", toStatus: "VERIFIED", actor: "Arif Pratama", occurredAt: "2026-06-17T06:25:00.000Z" },
  ] },
  { ...base(4, "MON-2026-044", "Peningkatan Kesehatan Ibu dan Anak", "REVISION_REQUESTED", "WARNING"), target: 74, actual: 69, periodicActual: 33, budget: 3_150_000_000, budgetRealization: 2_180_000_000, revisionReason: "Lengkapi bukti rekap dua kecamatan dan perbarui narasi capaian.", revisionNumber: 2 },
  { ...base(5, "MON-2026-039", "Pengelolaan Ketersediaan Obat Esensial", "IN_REVIEW", "ON_TRACK"), target: 80, actual: 81, periodicActual: 37, budget: 5_600_000_000, budgetRealization: 4_290_000_000 },
  { ...base(6, "MON-2026-035", "Pemeliharaan Sarana dan Prasarana Kesehatan", "RESUBMITTED", "WARNING"), target: 68, actual: 66, periodicActual: 30, revisionNumber: 2 },
  { ...base(7, "MON-2026-058", "Pembinaan Mutu Pelayanan Kesehatan", "DRAFT", "ON_TRACK"), target: 60, actual: 62, periodicActual: 30 },
  { ...base(8, "MON-2026-021", "Pelaporan Layanan Kesehatan Triwulan I", "DRAFT", "WARNING"), periodId: closedPeriodId, period: "Triwulan I", periodState: "CLOSED", allowedActions: [], target: 50, actual: 46, periodicActual: 46 },
  { ...base(9, "MON-2026-061", "Pemutakhiran Standar Pelayanan", "DRAFT", "CRITICAL"), target: null, targetAvailable: false, financialTarget: null, actual: 0, periodicActual: 0, narrative: "", cause: "", followUp: "", evidences: [] },
];

export const monitoringItems = monitoringFixtures;
export function getMonitoringItem(id: string) { return monitoringFixtures.find((item) => item.id === id || item.code === id); }
