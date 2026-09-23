import type { components } from "@/lib/api/schema";

export type SubmissionStatus = components["schemas"]["SubmissionStatus"];
export type Severity = components["schemas"]["Severity"];
export type PerformanceDirection = components["schemas"]["PerformanceDirection"];
export type PeriodState = components["schemas"]["PeriodState"];
export type AllowedAction = components["schemas"]["Submission"]["allowedActions"][number];
export type RealizationDraftRequest = components["schemas"]["RealizationDraftRequest"];

export interface EvidenceFile {
  id: string;
  name: string;
  size: number;
  type: string;
  status: "UPLOADED" | "FAILED";
  error?: string;
}

export interface WorkflowHistoryEntry {
  id: string;
  action: string;
  fromStatus: SubmissionStatus | null;
  toStatus: SubmissionStatus;
  actor: string;
  reason?: string;
  occurredAt: string;
}

export interface ProcurementOffer {
  id: string;
  code: string;
  vendor: string;
  amount: number;
  selected: boolean;
  warning?: string;
}

export interface ProcurementPackage {
  id: string;
  monitoringItemId: string;
  code: string;
  name: string;
  hps: number;
  offers: ProcurementOffer[];
  version: number;
}

export interface ProcurementPackageInput { code: string; name: string; hps: number; }
export interface ProcurementOfferInput { code: string; vendor: string; amount: number; selected: boolean; }

export interface MonitoringItem {
  id: string;
  code: string;
  submissionId: string;
  organizationId: string;
  organization: string;
  fiscalYearId: string;
  fiscalYear: number;
  periodId: string;
  period: string;
  periodState: PeriodState;
  program: string;
  activity: string;
  indicator: string;
  unit: string;
  performanceDirection: PerformanceDirection;
  targetRangeMinimum?: number | null;
  targetRangeMaximum?: number | null;
  target: number | null;
  targetAvailable: boolean;
  actual: number;
  periodicActual: number;
  budget: number;
  budgetVersion: number;
  budgetRealization: number;
  remainingBudget?: number;
  packages?: ProcurementPackage[];
  financialTarget: number | null;
  status: SubmissionStatus;
  allowedActions: AllowedAction[];
  severity: Severity;
  narrative: string;
  cause: string;
  followUp: string;
  evidences: EvidenceFile[];
  operationalVersion?: number;
  revisionNumber: number;
  revisionReason?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  version: number;
  updatedAt: string;
  history: WorkflowHistoryEntry[];
}

export interface MonitoringFilters {
  query?: string;
  status?: SubmissionStatus | "";
  fiscalYear?: number;
  periodId?: string;
}

export interface CompletenessCheck {
  key: string;
  label: string;
  complete: boolean;
  fieldHref?: string;
  required: boolean;
}

export interface FinancialCalculation {
  target: number | null;
  actual: number | null;
  deviation: number | null;
  performanceGap: number | null;
  severity: Severity | null;
}
