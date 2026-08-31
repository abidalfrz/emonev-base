import type { EvidenceFile, MonitoringFilters, MonitoringItem, RealizationDraftRequest } from "../domain/types";
import type { MonitoringRepository } from "./monitoring-repository";

export class HttpMonitoringRepository implements MonitoringRepository {
  constructor(private readonly baseUrl: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, { credentials: "include", headers: { "Content-Type": "application/json", ...init?.headers }, ...init });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? "Permintaan API gagal.");
    return body.data as T;
  }

  async list(filters: MonitoringFilters = {}) {
    const params = new URLSearchParams();
    if (filters.query) params.set("q", filters.query);
    if (filters.status) params.set("status", filters.status);
    if (filters.fiscalYear) params.set("fiscalYear", String(filters.fiscalYear));
    if (filters.periodId) params.set("periodId", filters.periodId);
    return this.request<MonitoringItem[]>(`/monitoring-items?${params}`);
  }
  async get(id: string) { return this.request<MonitoringItem>(`/monitoring-items/${id}`); }
  async saveDraft(id: string, payload: RealizationDraftRequest) { return this.request<MonitoringItem>(`/monitoring-items/${id}/realization-draft`, { method: "PUT", body: JSON.stringify(payload) }); }
  async submit(id: string) { return this.request<MonitoringItem>(`/submissions/${id}/submit`, { method: "POST" }); }
  async resubmit(id: string) { return this.request<MonitoringItem>(`/submissions/${id}/resubmit`, { method: "POST" }); }
  async addEvidence(id: string, evidence: EvidenceFile): Promise<MonitoringItem> { void id; void evidence; throw new Error("Evidence API belum didefinisikan pada OpenAPI baseline."); }
  async removeEvidence(id: string, evidenceId: string): Promise<MonitoringItem> { void id; void evidenceId; throw new Error("Evidence API belum didefinisikan pada OpenAPI baseline."); }
  async reset() { return this.list(); }
}
