export type ChecklistStatus = "DRAFT" | "PUBLISHED";
export type ChecklistProgressStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETE";
export type ChecklistItemReadiness = "BLOCKED" | "READY_TO_CONFIRM" | "CONFIRMED";

export interface ChecklistConfirmation {
  confirmed: boolean;
  confirmedBy: string;
  confirmedAt: string;
  version: number;
  operationalVersion: number;
}

export interface MonitoringChecklistItem {
  id: string;
  monitoringItemId: string;
  activityCode: string;
  subactivityCode: string;
  indicatorCode: string;
  required: boolean;
  requirePerformance: boolean;
  requireFinancial: boolean;
  requireHps: boolean;
  requireOffers: boolean;
  requireEvidence: boolean;
  readiness: ChecklistItemReadiness;
  unmetRequirements: string[];
  submissionStatus?: "DRAFT" | "SUBMITTED" | "IN_REVIEW" | "REVISION_REQUESTED" | "RESUBMITTED" | "VERIFIED" | null;
  confirmation: ChecklistConfirmation | null;
}

export interface MonitoringChecklist {
  id: string;
  code: string;
  title: string;
  organizationId: string;
  fiscalYearId: string;
  periodId: string;
  dueAt: string;
  status: ChecklistStatus;
  items: MonitoringChecklistItem[];
  version: number;
  completedItems: number;
  totalItems: number;
  progressStatus: ChecklistProgressStatus;
  isOverdue: boolean;
}

export interface ChecklistWriteInput {
  code: string;
  title: string;
  organizationId: string;
  fiscalYearId: string;
  periodId: string;
  dueAt: string;
  items: Array<{
    monitoringItemId: string;
    activityCode: string;
    subactivityCode: string;
    indicatorCode: string;
    required: boolean;
    requirePerformance: boolean;
    requireFinancial: boolean;
    requireHps: boolean;
    requireOffers: boolean;
    requireEvidence: boolean;
  }>;
}
