import type { Role } from "@/features/auth/domain";
import type { SubmissionStatus } from "@/features/workflow/domain";
export type ReportType = "CONSOLIDATED";
export type ReportFormat = "PDF" | "EXCEL";
export interface ReportSourceRow { id: string; organization: string; activity: string; status: SubmissionStatus; target: number; actual: number; completeness: number; budgetVersion: number; }
export interface ReportFilter { organization: string; period: string; }
export interface ReportSnapshot { sourceIds: string[]; budgetVersions: number[]; generatedAt: string; generatedBy: string; role: Role; templateVersion: string; checksum: string; }
export interface ReportJob { id: string; requestedByRole: Role; type: ReportType; official: boolean; format: ReportFormat; status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED"; filter: ReportFilter; recordCount: number; createdAt: string; snapshot: ReportSnapshot | null; failureReason?: string; }
