import type { ReviewAction, ReviewCommand, ReviewItem } from "../domain/types";
import type { ReviewRepository } from "./review-repository";
import type { EvidenceFile, MonitoringItem, ProcurementPackage, WorkflowHistoryEntry } from "@/features/monitoring/domain/types";

interface ApiRealization {
  revisionNumber?: number;
  version: number;
  performanceActual: string;
  financialActual: number;
  notes: string;
  cause: string;
  followUpPlan: string;
}

interface ApiBudgetVersion { versionNumber: number; amount: number; }
interface ApiTarget { value: string; }
interface ApiMonitoringItem {
  id: string;
  submissionId: string;
  organizationId: string;
  programCode: string;
  activityCode: string;
  subactivityCode: string;
  indicatorCode: string;
  fiscalYearId: string;
  periodId: string;
  status: MonitoringItem["status"];
  budgetVersion: ApiBudgetVersion;
  realization: ApiRealization;
  packages?: ProcurementPackage[];
  evidences?: EvidenceFile[];
  operationalVersion?: number;
  allowedActions?: MonitoringItem["allowedActions"];
}

interface ApiMonitoringEnvelope {
  item: ApiMonitoringItem;
  target?: ApiTarget | null;
  remainingBudget?: number;
  organizationName?: string;
  organizationCode?: string;
  submittedBy?: string;
  submittedAt?: string;
}

const endpoint: Record<ReviewAction, string> = {
  START_REVIEW: "start-review",
  REQUEST_REVISION: "request-revision",
  VERIFY: "verify",
  REOPEN: "reopen",
};

export class HttpReviewRepository implements ReviewRepository {
  constructor(private readonly baseUrl: string) {}
  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, { credentials: "include", headers: { "Content-Type": "application/json", ...init?.headers }, ...init });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? "Permintaan API gagal.");
    return body.data as T;
  }
  private normalize({ item, target: apiTarget, remainingBudget, organizationName, organizationCode, submittedBy, submittedAt }: ApiMonitoringEnvelope): ReviewItem {
    const financial = Number(item.realization.financialActual ?? 0);
    const actual = Number(item.realization.performanceActual ?? 0);
    const target = apiTarget ? Number(apiTarget.value) : null;
    const timestamp = submittedAt || new Date(0).toISOString();
    const history: WorkflowHistoryEntry[] = submittedAt ? [{
      id: `${item.submissionId}-submitted`,
      action: item.status === "RESUBMITTED" ? "RESUBMIT" : "SUBMIT",
      fromStatus: item.status === "RESUBMITTED" ? "REVISION_REQUESTED" : "DRAFT",
      toStatus: item.status === "RESUBMITTED" ? "RESUBMITTED" : "SUBMITTED",
      actor: submittedBy || "Satker",
      occurredAt: submittedAt,
    }] : [];
    return {
      id: item.id,
      code: item.subactivityCode || item.indicatorCode || item.id,
      submissionId: item.submissionId,
      organizationId: item.organizationId,
      organization: organizationName || organizationCode || item.organizationId,
      fiscalYearId: item.fiscalYearId,
      fiscalYear: Number(item.fiscalYearId.replace(/\D/g, "")) || new Date().getFullYear(),
      periodId: item.periodId,
      period: item.periodId,
      periodState: "OPEN",
      program: item.programCode,
      activity: item.activityCode,
      indicator: item.indicatorCode,
      unit: "%",
      performanceDirection: "HIGHER_IS_BETTER",
      target,
      targetAvailable: target !== null && Number.isFinite(target),
      actual,
      periodicActual: actual,
      budget: item.budgetVersion.amount,
      budgetVersion: item.budgetVersion.versionNumber,
      budgetRealization: financial,
      remainingBudget,
      packages: item.packages ?? [],
      financialTarget: null,
      status: item.status,
      allowedActions: item.allowedActions ?? [],
      severity: "ON_TRACK",
      narrative: item.realization.notes ?? "",
      cause: item.realization.cause ?? "",
      followUp: item.realization.followUpPlan ?? "",
      evidences: item.evidences ?? [],
      operationalVersion: item.operationalVersion,
      revisionNumber: item.realization.revisionNumber ?? 1,
      version: item.operationalVersion ?? item.realization.version,
      updatedAt: timestamp,
      history,
      inPimpinanScope: true,
      submittedBy: submittedBy || "Satker",
      submittedAt: timestamp,
      dueAt: timestamp,
      completeness: item.status === "DRAFT" || item.status === "REVISION_REQUESTED" ? 0 : 100,
      canReopen: true,
      officialRevisions: [],
    };
  }
  async list() {
    const rows = await this.request<ApiMonitoringEnvelope[]>("/monitoring-items");
    return rows.map((row) => this.normalize(row));
  }
  async get(id: string) { return this.normalize(await this.request<ApiMonitoringEnvelope>(`/monitoring-items/${id}`)); }
  async transition(id: string, action: ReviewAction, command: ReviewCommand) {
    const body = action === "VERIFY" ? { confirmation: command.confirmation, note: command.note } : action === "START_REVIEW" ? undefined : { reason: command.reason };
    const item = await this.request<ApiMonitoringItem>(`/submissions/${id}/${endpoint[action]}`, { method: "POST", body: body ? JSON.stringify(body) : undefined });
    return this.get(item.id);
  }
  async reset() { return this.list(); }
}
