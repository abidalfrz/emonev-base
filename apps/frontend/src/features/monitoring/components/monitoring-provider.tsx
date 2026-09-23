"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { EvidenceFile, MonitoringFilters, MonitoringItem, ProcurementOfferInput, ProcurementPackageInput, RealizationDraftRequest } from "../domain/types";
import { createMonitoringRepository } from "../services/create-monitoring-repository";

interface MonitoringContextValue {
  items: MonitoringItem[];
  loading: boolean;
  error: string | null;
  refresh: (filters?: MonitoringFilters) => Promise<void>;
  getItem: (id: string) => MonitoringItem | undefined;
  saveDraft: (id: string, payload: RealizationDraftRequest) => Promise<MonitoringItem>;
  transition: (id: string, action: "SUBMIT" | "RESUBMIT") => Promise<MonitoringItem>;
  addEvidence: (id: string, evidence: EvidenceFile, file?: File) => Promise<MonitoringItem>;
  removeEvidence: (id: string, evidenceId: string) => Promise<MonitoringItem>;
  addPackage: (id: string, input: ProcurementPackageInput) => Promise<MonitoringItem>;
  addOffer: (id: string, packageId: string, input: ProcurementOfferInput) => Promise<MonitoringItem>;
  reset: () => Promise<void>;
}

const MonitoringContext = createContext<MonitoringContextValue | null>(null);

export function MonitoringProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(() => createMonitoringRepository(), []);
  const [items, setItems] = useState<MonitoringItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (filters?: MonitoringFilters) => {
    setLoading(true); setError(null);
    try { setItems(await repository.list(filters)); } catch (reason) { setError(reason instanceof Error ? reason.message : "Data monitoring gagal dimuat."); }
    finally { setLoading(false); }
  }, [repository]);

  useEffect(() => {
    let active = true;
    repository.list().then((data) => { if (active) setItems(data); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Data monitoring gagal dimuat."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [repository]);
  const update = (next: MonitoringItem) => { setItems((current) => current.map((item) => item.id === next.id ? next : item)); return next; };

  const value = useMemo<MonitoringContextValue>(() => ({
    items, loading, error, refresh,
    getItem: (id) => items.find((item) => item.id === id || item.code === id),
    saveDraft: async (id, payload) => update(await repository.saveDraft(id, payload)),
    transition: async (id, action) => update(action === "SUBMIT" ? await repository.submit(id) : await repository.resubmit(id)),
    addEvidence: async (id, evidence, file) => update(await repository.addEvidence(id, evidence, file)),
    removeEvidence: async (id, evidenceId) => update(await repository.removeEvidence(id, evidenceId)),
    addPackage: async (id, input) => update(await repository.addPackage(id, input)),
    addOffer: async (id, packageId, input) => update(await repository.addOffer(id, packageId, input)),
    reset: async () => { setItems(await repository.reset()); setError(null); },
  }), [error, items, loading, refresh, repository]);

  return <MonitoringContext.Provider value={value}>{children}</MonitoringContext.Provider>;
}

export function useMonitoring() {
  const value = useContext(MonitoringContext);
  if (!value) throw new Error("useMonitoring harus digunakan di dalam MonitoringProvider.");
  return value;
}
