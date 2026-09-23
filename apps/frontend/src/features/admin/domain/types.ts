import type { Role } from "@/features/auth/domain";
import type { PeriodState } from "@/features/monitoring/domain/types";

export type ActiveStatus = "ACTIVE" | "INACTIVE";
export type PeriodCycle = "MONTHLY" | "QUARTERLY" | "SEMESTER";
export type MasterKind = "PROGRAM" | "ACTIVITY" | "SUBACTIVITY" | "MEASURE" | "INDICATOR" | "UNIT" | "FUNDING_SOURCE";
export type OrganizationScopedMasterKind = Exclude<MasterKind, "UNIT" | "FUNDING_SOURCE">;
export type ImportResourceType = "FULL_WORKBOOK" | "ORGANIZATIONS" | "PROGRAMS" | "ACTIVITIES" | "SUBACTIVITIES" | "INDICATORS" | "UNITS_OF_MEASURE" | "FUNDING_SOURCES";

export interface InstitutionConfig { applicationName: string; agencyName: string; shortName: string; address: string; email: string; phone: string; website: string; helpdesk: string; reportHeader: string; reportFooter: string; version: number; }
export interface AdminOrganization { id: string; code: string; name: string; label: string; parentId: string | null; status: ActiveStatus; userCount: number; }
export interface AdminUser { id: string; name: string; email: string; role: Role; scopeIds: string[]; scopeMode: "SELF" | "SELF_AND_DESCENDANTS"; status: ActiveStatus; lastLogin: string | null; }
export interface UserAccessUpdateInput { role?: Role; scopeIds?: string[]; active?: boolean; }
export interface FiscalYear { id: string; year: number; startDate: string; endDate: string; active: boolean; }
export interface AdminPeriod { id: string; fiscalYearId: string; name: string; cycle: PeriodCycle; startDate: string; endDate: string; submissionDeadline: string; state: PeriodState; }
export interface MasterRecord { id: string; kind: MasterKind; code: string; name: string; organizationId?: string; parentId?: string; description?: string; dimension?: "PERFORMANCE" | "FINANCIAL"; unit?: string; aggregation?: "SUM" | "WEIGHTED_AVERAGE" | "LAST_VALUE" | "NONE"; direction?: "HIGHER_IS_BETTER" | "LOWER_IS_BETTER" | "TARGET_RANGE"; status: ActiveStatus; rowVersion?: number; }
export interface MasterRecordInput { kind: MasterKind; code: string; name: string; organizationId?: string; parentId?: string; }
export interface AdminTarget { id: string; organizationId: string; organization: string; activityId: string; activity: string; indicatorId: string; indicator: string; fiscalYearId: string; horizon: "ANNUAL" | "PERIOD"; periodId: string | null; period: string | null; dimension: "PERFORMANCE" | "FINANCIAL"; valueType: "PERIODIC" | "CUMULATIVE" | null; value: number; version: number; }
export interface TargetCreateInput { organizationId: string; activityId: string; indicatorId: string; fiscalYearId: string; horizon: "ANNUAL" | "PERIOD"; periodId: string | null; dimension: "PERFORMANCE" | "FINANCIAL"; valueType: "PERIODIC" | "CUMULATIVE" | null; value: number; }
export interface BudgetVersion { versionNumber: number; amount: number; effectiveAt: string; reason: string; createdBy: string; createdAt: string; }
export interface BudgetCreateInput { organizationId: string; fiscalYearId: string; activityId: string; subactivityId: string; amount: number; currency: "IDR"; fundingSourceId: string | null; effectiveAt: string; reason: string; }
export interface AdminBudget { id: string; organizationId: string; organization: string; fiscalYearId: string; fiscalYear: number; activityId: string; activity: string; subactivityId: string | null; subactivity: string | null; currency: "IDR"; fundingSourceId: string | null; fundingSource: string; versions: BudgetVersion[]; }
export interface SeverityThreshold { id: string; organization: string; dimension: "PERFORMANCE" | "FINANCIAL"; warningGap: number; criticalGap: number; effectiveFrom: string; version: number; updatedAt: string; }
export interface ImportRowError { rowNumber: number; field: string; problem: string; expectedCorrection: string; }
export interface ImportPreviewRow { rowNumber: number; sheet?: string; action?: "CREATE" | "UPDATE" | "UNCHANGED" | "INVALID"; valid: boolean; values: Record<string, string>; errors: ImportRowError[]; }
export interface ImportSection { name: string; status: string; totalRows: number; validRows: number; warningRows: number; errorRows: number; createdRows?: number; updatedRows?: number; unchangedRows?: number; errors?: ImportRowError[]; }
export type ImportJobStatus = "UPLOADED" | "VALIDATING" | "READY_FOR_PREVIEW" | "AWAITING_APPROVAL" | "IMPORTING" | "COMPLETED" | "FAILED";
export interface ImportJob { id: string; resourceType: ImportResourceType; fileName: string; status: ImportJobStatus; totalRows: number; validRows: number; errorRows: number; duplicateRows: number; previewVersion: string; rows: ImportPreviewRow[]; sections?: ImportSection[]; createdBy?: string; createdAt: string; }
export interface ImportListQuery { page?: number; pageSize?: number; search?: string; status?: ImportJobStatus | ""; }
export interface ImportListResult { items: ImportJob[]; page: number; pageSize: number; totalItems: number; totalPages: number; }
export interface AuditEvent { id: string; occurredAt: string; actorType: "USER" | "SYSTEM"; actor: string; action: string; entityType: string; entityId: string; organization?: string; previousValue: Record<string, unknown> | null; newValue: Record<string, unknown> | null; reason?: string; requestId: string; }

export interface AdminState {
  institution: InstitutionConfig;
  organizations: AdminOrganization[];
  users: AdminUser[];
  fiscalYears: FiscalYear[];
  periods: AdminPeriod[];
  masterRecords: MasterRecord[];
  targets: AdminTarget[];
  budgets: AdminBudget[];
  thresholds: SeverityThreshold[];
  imports: ImportJob[];
  auditEvents: AuditEvent[];
}
