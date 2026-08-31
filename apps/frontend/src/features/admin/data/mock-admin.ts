import type { AdminState, AuditEvent } from "../domain/types";

const now = "2026-08-30T03:15:00.000Z";
const audit = (index: number, action: string, entityType: string, entityId: string, reason?: string): AuditEvent => ({ id: `99000000-0000-4000-8000-${String(index).padStart(12, "0")}`, occurredAt: `2026-08-${String(20 + index).padStart(2, "0")}T03:15:00.000Z`, actorType: "USER", actor: "Rina Wulandari", action, entityType, entityId, previousValue: index % 2 ? { status: "INACTIVE" } : null, newValue: { status: "ACTIVE" }, reason, requestId: `98000000-0000-4000-8000-${String(index).padStart(12, "0")}` });

export const adminFixture: AdminState = {
  institution: { applicationName: "E-Monev Kota Nusantara", agencyName: "Pemerintah Kota Nusantara", shortName: "Pemkot Nusantara", address: "Jalan Pemerintahan Nomor 1, Kota Nusantara", email: "emonev@nusantara.go.id", phone: "(021) 555-0199", website: "https://nusantara.go.id", helpdesk: "helpdesk@nusantara.go.id", reportHeader: "Laporan Monitoring dan Evaluasi Pemerintah Kota Nusantara", reportFooter: "Dokumen dihasilkan oleh E-Monev Kota Nusantara", version: 3 },
  organizations: [
    { id: "org-root", code: "INST-001", name: "Pemerintah Kota Nusantara", label: "Institution", parentId: null, status: "ACTIVE", userCount: 4 },
    { id: "org-health", code: "OPD-001", name: "Dinas Kesehatan", label: "OPD", parentId: "org-root", status: "ACTIVE", userCount: 12 },
    { id: "org-edu", code: "OPD-002", name: "Dinas Pendidikan", label: "OPD", parentId: "org-root", status: "ACTIVE", userCount: 10 },
    { id: "org-pupr", code: "OPD-003", name: "Dinas PUPR", label: "OPD", parentId: "org-root", status: "ACTIVE", userCount: 9 },
    { id: "org-social", code: "OPD-004", name: "Dinas Sosial", label: "OPD", parentId: "org-root", status: "ACTIVE", userCount: 7 },
    { id: "org-health-unit", code: "UNIT-001", name: "UPTD Puskesmas Utara", label: "Unit", parentId: "org-health", status: "INACTIVE", userCount: 2 },
  ],
  users: [
    { id: "usr-admin", name: "Rina Wulandari", email: "rina@nusantara.go.id", role: "ADMIN", scopeIds: ["org-root"], scopeMode: "SELF_AND_DESCENDANTS", status: "ACTIVE", lastLogin: now },
    { id: "usr-pimpinan", name: "Arif Pratama", email: "arif@nusantara.go.id", role: "PIMPINAN", scopeIds: ["org-root"], scopeMode: "SELF_AND_DESCENDANTS", status: "ACTIVE", lastLogin: "2026-08-29T02:20:00.000Z" },
    { id: "usr-satker-1", name: "Dewi Anggraini", email: "dewi@dinkes.nusantara.go.id", role: "SATKER", scopeIds: ["org-health"], scopeMode: "SELF", status: "ACTIVE", lastLogin: "2026-08-30T01:10:00.000Z" },
    { id: "usr-satker-2", name: "Siti Rahma", email: "siti@disdik.nusantara.go.id", role: "SATKER", scopeIds: ["org-edu"], scopeMode: "SELF", status: "INACTIVE", lastLogin: null },
  ],
  fiscalYears: [{ id: "fy-2025", year: 2025, startDate: "2025-01-01", endDate: "2025-12-31", active: false }, { id: "fy-2026", year: 2026, startDate: "2026-01-01", endDate: "2026-12-31", active: true }],
  periods: [
    { id: "period-q1", fiscalYearId: "fy-2026", name: "Triwulan I", cycle: "QUARTERLY", startDate: "2026-01-01", endDate: "2026-03-31", submissionDeadline: "2026-04-10T16:59:59.000Z", state: "CLOSED" },
    { id: "period-q2", fiscalYearId: "fy-2026", name: "Triwulan II", cycle: "QUARTERLY", startDate: "2026-04-01", endDate: "2026-06-30", submissionDeadline: "2026-07-10T16:59:59.000Z", state: "OPEN" },
    { id: "period-q3", fiscalYearId: "fy-2026", name: "Triwulan III", cycle: "QUARTERLY", startDate: "2026-07-01", endDate: "2026-09-30", submissionDeadline: "2026-10-10T16:59:59.000Z", state: "CLOSED" },
  ],
  masterRecords: [
    { id: "program-1", kind: "PROGRAM", code: "1.02.01", name: "Program Pelayanan Kesehatan", status: "ACTIVE" },
    { id: "activity-1", kind: "ACTIVITY", code: "1.02.01.2.01", name: "Peningkatan Layanan Kesehatan Dasar", parentId: "program-1", status: "ACTIVE" },
    { id: "subactivity-1", kind: "SUBACTIVITY", code: "1.02.01.2.01.01", name: "Pelayanan Puskesmas", parentId: "activity-1", status: "ACTIVE" },
    { id: "indicator-1", kind: "INDICATOR", code: "IK-001", name: "Persentase fasilitas memenuhi standar", unit: "%", aggregation: "WEIGHTED_AVERAGE", direction: "HIGHER_IS_BETTER", status: "ACTIVE" },
    { id: "unit-1", kind: "UNIT", code: "PCT", name: "Persen", status: "ACTIVE" },
    { id: "funding-1", kind: "FUNDING_SOURCE", code: "APBD", name: "Anggaran Pendapatan dan Belanja Daerah", status: "ACTIVE" },
    { id: "funding-2", kind: "FUNDING_SOURCE", code: "DAK", name: "Dana Alokasi Khusus", status: "INACTIVE" },
  ],
  targets: [
    { id: "target-1", organization: "Dinas Kesehatan", indicator: "Persentase fasilitas memenuhi standar", horizon: "ANNUAL", period: null, dimension: "PERFORMANCE", valueType: null, value: 90, version: 2 },
    { id: "target-2", organization: "Dinas Kesehatan", indicator: "Persentase fasilitas memenuhi standar", horizon: "PERIOD", period: "Triwulan II", dimension: "PERFORMANCE", valueType: "CUMULATIVE", value: 76, version: 1 },
  ],
  budgets: [
    { id: "budget-1", organization: "Dinas Kesehatan", activity: "Peningkatan Layanan Kesehatan Dasar", fundingSource: "APBD", versions: [{ versionNumber: 1, amount: 4_500_000_000, effectiveAt: "2026-01-01", reason: "Pagu awal APBD 2026", createdBy: "Rina Wulandari", createdAt: "2026-01-02T03:00:00.000Z" }, { versionNumber: 2, amount: 4_850_000_000, effectiveAt: "2026-04-01", reason: "Penyesuaian hasil evaluasi triwulan I", createdBy: "Rina Wulandari", createdAt: "2026-04-02T03:00:00.000Z" }] },
    { id: "budget-2", organization: "Dinas Pendidikan", activity: "Rehabilitasi Ruang Kelas", fundingSource: "DAK", versions: [{ versionNumber: 1, amount: 8_200_000_000, effectiveAt: "2026-01-01", reason: "Pagu awal DAK 2026", createdBy: "Rina Wulandari", createdAt: "2026-01-02T03:10:00.000Z" }] },
  ],
  thresholds: [
    { id: "threshold-performance", dimension: "PERFORMANCE", warningGap: 5, criticalGap: 15, updatedAt: now },
    { id: "threshold-physical", dimension: "PHYSICAL", warningGap: 7.5, criticalGap: 20, updatedAt: now },
    { id: "threshold-financial", dimension: "FINANCIAL", warningGap: 10, criticalGap: 25, updatedAt: now },
  ],
  imports: [],
  auditEvents: [audit(1, "USER_ROLE_CHANGED", "User", "usr-satker-2", "Penyesuaian penugasan"), audit(2, "BUDGET_REVISED", "Budget", "budget-1", "Evaluasi triwulan I"), audit(3, "PERIOD_OPENED", "Period", "period-q2"), audit(4, "INSTITUTION_PROFILE_UPDATED", "Institution", "org-root"), audit(5, "ORGANIZATION_DEACTIVATED", "Organization", "org-health-unit", "Unit tidak beroperasi")].reverse(),
};
