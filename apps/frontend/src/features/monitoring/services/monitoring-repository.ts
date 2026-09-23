import type { EvidenceFile, MonitoringFilters, MonitoringItem, ProcurementOfferInput, ProcurementPackageInput, RealizationDraftRequest } from "../domain/types";

export interface MonitoringRepository {
  list(filters?: MonitoringFilters): Promise<MonitoringItem[]>;
  get(id: string): Promise<MonitoringItem | null>;
  saveDraft(id: string, payload: RealizationDraftRequest): Promise<MonitoringItem>;
  submit(id: string): Promise<MonitoringItem>;
  resubmit(id: string): Promise<MonitoringItem>;
  addEvidence(id: string, evidence: EvidenceFile, file?: File): Promise<MonitoringItem>;
  removeEvidence(id: string, evidenceId: string): Promise<MonitoringItem>;
  addPackage(id: string, input: ProcurementPackageInput): Promise<MonitoringItem>;
  addOffer(id: string, packageId: string, input: ProcurementOfferInput): Promise<MonitoringItem>;
  reset(): Promise<MonitoringItem[]>;
}
