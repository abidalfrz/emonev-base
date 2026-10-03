import type { EvidenceFile, MonitoringFilters, MonitoringItem, ProcurementOfferInput, ProcurementPackage, ProcurementPackageInput, RealizationDraftRequest } from "../domain/types";
import type { MonitoringRepository } from "./monitoring-repository";

interface ApiRealization { version: number; performanceActual: string; financialActual: number; notes: string; cause: string; followUpPlan: string; }
interface ApiBudgetVersion { versionNumber: number; amount: number; }
interface ApiTarget { value: string; }
interface ApiProcurementPackage extends Omit<ProcurementPackage, "offers"> { offers?: ProcurementPackage["offers"] | null; }
interface ApiMonitoringItem { id: string; submissionId: string; organizationId: string; programCode: string; activityCode: string; subactivityCode: string; indicatorCode: string; fiscalYearId: string; periodId: string; status: MonitoringItem["status"]; budgetVersion: ApiBudgetVersion; realization: ApiRealization; packages?: ApiProcurementPackage[] | null; evidences?: EvidenceFile[] | null; operationalVersion?: number; allowedActions: MonitoringItem["allowedActions"]; }
interface ApiMonitoringEnvelope { item: ApiMonitoringItem; target?: ApiTarget | null; remainingBudget: number; }

export class HttpMonitoringRepository implements MonitoringRepository {
  constructor(private readonly baseUrl: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, { credentials: "include", headers: { "Content-Type": "application/json", ...init?.headers }, ...init });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? "Permintaan API gagal.");
    return body.data as T;
  }

  private normalize({ item, target: apiTarget, remainingBudget }: ApiMonitoringEnvelope): MonitoringItem {
    const financial = Number(item.realization.financialActual ?? 0);
    const performance = Number(item.realization.performanceActual ?? 0);
    const target = apiTarget ? Number(apiTarget.value) : null;
    return {
      id: item.id, code: item.subactivityCode || item.indicatorCode || item.id, submissionId: item.submissionId,
      organizationId: item.organizationId, organization: item.organizationId, fiscalYearId: item.fiscalYearId,
      fiscalYear: Number(item.fiscalYearId.replace(/\D/g, "")) || new Date().getFullYear(), periodId: item.periodId,
      period: item.periodId, periodState: "OPEN", program: item.programCode, activity: item.activityCode,
      indicator: item.indicatorCode, unit: "%", performanceDirection: "HIGHER_IS_BETTER", target,
      targetAvailable: target !== null && Number.isFinite(target), actual: performance, periodicActual: performance, budget: item.budgetVersion.amount,
      budgetVersion: item.budgetVersion.versionNumber, budgetRealization: financial, remainingBudget,
      packages: (item.packages ?? []).map((entry) => ({ ...entry, offers: entry.offers ?? [] })), financialTarget: null, status: item.status, allowedActions: item.allowedActions,
      severity: "ON_TRACK", narrative: item.realization.notes ?? "", cause: item.realization.cause ?? "",
      followUp: item.realization.followUpPlan ?? "", evidences: item.evidences ?? [], operationalVersion: item.operationalVersion, revisionNumber: 0,
      version: item.realization.version, updatedAt: new Date().toISOString(), history: [],
    };
  }

  async list(filters: MonitoringFilters = {}) {
    const params = new URLSearchParams();
    if (filters.query) params.set("q", filters.query);
    if (filters.status) params.set("status", filters.status);
    if (filters.fiscalYear) params.set("fiscalYearId", String(filters.fiscalYear));
    if (filters.periodId) params.set("periodId", filters.periodId);
    const rows = await this.request<ApiMonitoringEnvelope[]>(`/monitoring-items?${params}`);
    return rows.map((row) => this.normalize(row));
  }
  async get(id: string) { return this.normalize(await this.request<ApiMonitoringEnvelope>(`/monitoring-items/${id}`)); }
  async saveDraft(id: string, payload: RealizationDraftRequest) {
    const performance = payload.values.find((entry) => entry.dimension === "PERFORMANCE" && entry.valueType === "CUMULATIVE")?.actual ?? "0";
    const financial = payload.values.find((entry) => entry.dimension === "FINANCIAL")?.actual ?? "0";
    const item = await this.request<ApiMonitoringItem>(`/monitoring-items/${id}/realization-draft`, { method: "PUT", body: JSON.stringify({ version: payload.version, performanceActual: performance, financialActual: Number(financial), notes: payload.notes, cause: payload.cause, followUpPlan: payload.followUpPlan }) });
    return (await this.get(item.id))!;
  }
  private async transition(id: string, action: "submit" | "resubmit") {
    const item = await this.request<ApiMonitoringItem>(`/submissions/${id}/${action}`, { method: "POST" });
    return (await this.get(item.id))!;
  }
  async submit(id: string) { return this.transition(id, "submit"); }
  async resubmit(id: string) { return this.transition(id, "resubmit"); }
  async addPackage(id: string, input: ProcurementPackageInput) {
    await this.request<ProcurementPackage>(`/monitoring-items/${id}/packages`, { method: "POST", body: JSON.stringify(input) });
    return (await this.get(id))!;
  }
  async addOffer(id: string, packageId: string, input: ProcurementOfferInput) {
    await this.request(`/monitoring-items/${id}/packages/${packageId}/offers`, { method: "POST", body: JSON.stringify(input) });
    return (await this.get(id))!;
  }
  async addEvidence(id: string, evidence: EvidenceFile, file?: File): Promise<MonitoringItem> {
    if (!file) throw new Error("File bukti tidak tersedia.");
    const data = new FormData(); data.append("file", file);
    const response = await fetch(`${this.baseUrl}/monitoring-items/${id}/evidences`, { method: "POST", credentials: "include", body: data });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? "Bukti gagal diunggah.");
    void evidence;
    return (await this.get(id))!;
  }
  async removeEvidence(id: string, evidenceId: string): Promise<MonitoringItem> {
    const response = await fetch(`${this.baseUrl}/monitoring-items/${id}/evidences/${evidenceId}`, { method: "DELETE", credentials: "include" });
    if (!response.ok) { const body = await response.json(); throw new Error(body?.error?.message ?? "Bukti gagal dihapus."); }
    return (await this.get(id))!;
  }
  async reset() { return this.list(); }
}
