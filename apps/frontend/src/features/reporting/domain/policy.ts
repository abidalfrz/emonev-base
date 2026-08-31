import type { Role } from "@/features/auth/domain";
import { hasPermission } from "@/features/auth/permissions";
import type { ReportFilter, ReportSourceRow } from "./types";

export function reportScope(role: Role) { return role === "SATKER" ? { locked: true, organizations: ["Dinas Kesehatan"] } : { locked: false, organizations: [] as string[] }; }
export function scopeReportRows(rows: ReportSourceRow[], role: Role) { const scope = reportScope(role); return scope.locked ? rows.filter((row) => scope.organizations.includes(row.organization)) : rows; }
export function effectiveReportFilter(filter: ReportFilter, role: Role): ReportFilter { const scope = reportScope(role); return scope.locked ? { ...filter, organization: scope.organizations[0] } : filter; }
export function assertReportScope(role: Role, filter: ReportFilter) { const scope = reportScope(role); if (scope.locked && !scope.organizations.includes(filter.organization)) throw new Error("Filter Organization berada di luar scope Satker."); }

export function filterReportRows(rows: ReportSourceRow[], filter: ReportFilter) { return rows.filter((row) => filter.organization === "ALL" || row.organization === filter.organization); }
export function officialEligibleRows(rows: ReportSourceRow[], filter: ReportFilter) { return filterReportRows(rows, filter).filter((row) => row.status === "VERIFIED"); }
export function canGenerateOfficial(role: Role) { return hasPermission(role, "report.official.generate"); }
export function assertOfficialReport(role: Role, rows: ReportSourceRow[]) { if (!canGenerateOfficial(role)) throw new Error("Role ini tidak memiliki kewenangan membuat laporan resmi."); if (rows.length === 0) throw new Error("Tidak ada data Verified yang memenuhi filter laporan resmi."); }
