import type { MonitoringItem, WorkflowHistoryEntry } from "@/features/monitoring/domain/types";

export type PerformanceDirection = "HIGHER_IS_BETTER" | "LOWER_IS_BETTER";
export type ReviewAction = "START_REVIEW" | "REQUEST_REVISION" | "VERIFY" | "REOPEN";

export interface OfficialRevision {
  revisionNumber: number;
  actual: number;
  budgetRealization: number;
  verifiedBy: string;
  verifiedAt: string;
  status: "VERIFIED";
}

export interface ReviewItem extends MonitoringItem {
  /** Ditentukan oleh backend pada adapter HTTP; fixture mock tetap memakai scope lokal. */
  inPimpinanScope?: boolean;
  submittedBy: string;
  submittedAt: string;
  dueAt: string;
  completeness: number;
  performanceDirection: PerformanceDirection;
  canReopen: boolean;
  officialRevisions: OfficialRevision[];
}

export interface ReviewCommand {
  expectedVersion: number;
  reason?: string;
  note?: string;
  confirmation?: boolean;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  itemCount: number;
  pendingReview: number;
  verified: number;
  completeness: number;
  budget: number;
  financialProgress: number;
  performanceProgress: number;
  majorDeviationCount: number;
}

export interface PimpinanDashboardSummary {
  totalBudget: number;
  financialProgress: number;
  performanceProgress: number;
  completeness: number;
  lateCount: number;
  criticalCount: number;
  pendingReview: number;
  officialCount: number;
  organizations: OrganizationSummary[];
}

export interface ReviewResult {
  item: ReviewItem;
  event: WorkflowHistoryEntry;
}
