import type { Role } from "@/features/auth/domain";
import type { SubmissionStatus } from "@/features/workflow/domain";
export type ReportType = "MONITORING_RECAP" | "REALIZATION_BY_ORGANIZATION" | "TARGET_VS_ACTUAL" | "DEVIATION" | "REPORTING_COMPLETENESS";
export type ReportFormat = "PDF" | "EXCEL";
export interface ReportSourceRow { id: string; organization: string; activity: string; status: SubmissionStatus; target: number; actual: number; completeness: number; budgetVersion: number; }
export interface ReportFilter { type: ReportType; organization: string; period: string; }
export interface ReportSnapshot { sourceIds: string[]; budgetVersions: number[]; generatedAt: string; generatedBy: string; role: Role; templateVersion: string; checksum: string; }
export interface ReportJob { id: string; requestedByRole: Role; official: boolean; format: ReportFormat; status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED"; filter: ReportFilter; recordCount: number; createdAt: string; snapshot: ReportSnapshot | null; failureReason?: string; }
