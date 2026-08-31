import type { EvidenceFile, MonitoringFilters, MonitoringItem, RealizationDraftRequest } from "../domain/types";

export interface MonitoringRepository {
  list(filters?: MonitoringFilters): Promise<MonitoringItem[]>;
  get(id: string): Promise<MonitoringItem | null>;
  saveDraft(id: string, payload: RealizationDraftRequest): Promise<MonitoringItem>;
  submit(id: string): Promise<MonitoringItem>;
  resubmit(id: string): Promise<MonitoringItem>;
  addEvidence(id: string, evidence: EvidenceFile): Promise<MonitoringItem>;
  removeEvidence(id: string, evidenceId: string): Promise<MonitoringItem>;
  reset(): Promise<MonitoringItem[]>;
}
