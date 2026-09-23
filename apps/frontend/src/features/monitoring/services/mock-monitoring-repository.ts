import { monitoringFixtures } from "../data/mock-monitoring";
import { applyDraft, applySatkerTransition, assertSatkerMutation, DomainPreviewError, getEffectiveSeverity } from "../domain/policy";
import type { EvidenceFile, MonitoringFilters, MonitoringItem, ProcurementOfferInput, ProcurementPackageInput, RealizationDraftRequest } from "../domain/types";
import type { MonitoringRepository } from "./monitoring-repository";

const storageKey = "e-monev:monitoring:v5";
const cloneFixtures = () => structuredClone(monitoringFixtures);

export class MockMonitoringRepository implements MonitoringRepository {
  private items = cloneFixtures();

  constructor() {
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        try {
          this.items = (JSON.parse(stored) as MonitoringItem[]).map((item) => {
            const migrated = { ...item, performanceDirection: item.performanceDirection ?? "HIGHER_IS_BETTER" };
            return { ...migrated, severity: getEffectiveSeverity(migrated) };
          });
        } catch { window.localStorage.removeItem(storageKey); }
      }
    }
  }

  private persist() { if (typeof window !== "undefined") window.localStorage.setItem(storageKey, JSON.stringify(this.items)); }
  private find(id: string) { return this.items.find((item) => item.id === id || item.code === id); }
  private replace(next: MonitoringItem) { this.items = this.items.map((item) => item.id === next.id ? next : item); this.persist(); return structuredClone(next); }

  async list(filters: MonitoringFilters = {}) {
    const query = filters.query?.trim().toLocaleLowerCase("id-ID") ?? "";
    return structuredClone(this.items.filter((item) => {
      const textMatch = !query || [item.code, item.program, item.activity, item.indicator].some((value) => value.toLocaleLowerCase("id-ID").includes(query));
      return textMatch && (!filters.status || item.status === filters.status) && (!filters.fiscalYear || item.fiscalYear === filters.fiscalYear) && (!filters.periodId || item.periodId === filters.periodId);
    }));
  }

  async get(id: string) { const item = this.find(id); return item ? structuredClone(item) : null; }

  async saveDraft(id: string, payload: RealizationDraftRequest) {
    const item = this.find(id);
    if (!item) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Monitoring item tidak ditemukan.");
    return this.replace(applyDraft(item, payload));
  }

  async submit(id: string) { const item = this.find(id); if (!item) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Monitoring item tidak ditemukan."); return this.replace(applySatkerTransition(item, "SUBMIT")); }
  async resubmit(id: string) { const item = this.find(id); if (!item) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Monitoring item tidak ditemukan."); return this.replace(applySatkerTransition(item, "RESUBMIT")); }

  async addEvidence(id: string, evidence: EvidenceFile, file?: File) {
	void file;
    const item = this.find(id);
    if (!item) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Monitoring item tidak ditemukan.");
    assertSatkerMutation(item, "SAVE_DRAFT");
    return this.replace({ ...item, evidences: [...item.evidences, evidence], version: item.version + 1, updatedAt: new Date().toISOString() });
  }

  async removeEvidence(id: string, evidenceId: string) {
    const item = this.find(id);
    if (!item) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Monitoring item tidak ditemukan.");
    assertSatkerMutation(item, "SAVE_DRAFT");
    return this.replace({ ...item, evidences: item.evidences.filter((file) => file.id !== evidenceId), version: item.version + 1, updatedAt: new Date().toISOString() });
  }

  async addPackage(id: string, input: ProcurementPackageInput) {
    const item = this.find(id);
    if (!item) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Monitoring item tidak ditemukan.");
    assertSatkerMutation(item, "SAVE_DRAFT");
    const remaining = item.budget - item.budgetRealization;
    if (input.hps > remaining) throw new DomainPreviewError("VALIDATION_FAILED", "HPS tidak boleh melebihi sisa Pagu.");
    const procurementPackage = { id: crypto.randomUUID(), monitoringItemId: item.id, ...input, offers: [], version: 1 };
    return this.replace({ ...item, packages: [...(item.packages ?? []), procurementPackage], version: item.version + 1, updatedAt: new Date().toISOString() });
  }

  async addOffer(id: string, packageId: string, input: ProcurementOfferInput) {
    const item = this.find(id);
    if (!item) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Monitoring item tidak ditemukan.");
    assertSatkerMutation(item, "SAVE_DRAFT");
    const packages = item.packages ?? [];
    const target = packages.find((entry) => entry.id === packageId);
    if (!target) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Paket pekerjaan tidak ditemukan.");
    const offer = { id: crypto.randomUUID(), ...input, warning: input.amount > target.hps ? "Penawaran melebihi HPS" : undefined };
    const nextPackages = packages.map((entry) => entry.id !== packageId ? entry : { ...entry, version: entry.version + 1, offers: [...entry.offers.map((row) => input.selected ? { ...row, selected: false } : row), offer] });
    return this.replace({ ...item, packages: nextPackages, version: item.version + 1, updatedAt: new Date().toISOString() });
  }

  async reset() { this.items = cloneFixtures(); this.persist(); return structuredClone(this.items); }
}
