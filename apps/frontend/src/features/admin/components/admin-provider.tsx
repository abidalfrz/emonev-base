"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createAdminRepository } from "../services/create-admin-repository";
import type { AdminState, ImportResourceType, InstitutionConfig, MasterKind } from "../domain/types";

interface AdminContextValue { state: AdminState | null; loading: boolean; error: string | null; saveInstitution(input: InstitutionConfig): Promise<void>; toggleOrganization(id: string): Promise<void>; updateUser(id: string, input: { role?: "SATKER" | "PIMPINAN" | "ADMIN"; scopeIds?: string[]; active?: boolean }): Promise<void>; transitionPeriod(id: string, action: "OPEN" | "CLOSE" | "REOPEN", reason?: string): Promise<void>; addMasterRecord(input: { kind: MasterKind; code: string; name: string }): Promise<void>; reviseBudget(id: string, expectedVersion: number, amount: number, reason: string): Promise<void>; saveThreshold(id: string, warningGap: number, criticalGap: number): Promise<void>; uploadImport(resourceType: ImportResourceType, fileName: string, clean?: boolean): Promise<void>; confirmImport(id: string, previewVersion: string): Promise<void>; reset(): Promise<void>; }
const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(() => createAdminRepository(), []);
  const [state, setState] = useState<AdminState | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  useEffect(() => { let active = true; repository.getState().then((data) => { if (active) setState(data); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Data Admin gagal dimuat."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [repository]);
  const run = useCallback(async (operation: () => Promise<AdminState>) => { setError(null); try { setState(await operation()); } catch (reason) { setError(reason instanceof Error ? reason.message : "Aksi Admin gagal diproses."); throw reason; } }, []);
  const value = useMemo<AdminContextValue>(() => ({ state, loading, error, saveInstitution: (input) => run(() => repository.saveInstitution(input)), toggleOrganization: (id) => run(() => repository.toggleOrganization(id)), updateUser: (id, input) => run(() => repository.updateUser(id, input)), transitionPeriod: (id, action, reason) => run(() => repository.transitionPeriod(id, action, reason)), addMasterRecord: (input) => run(() => repository.addMasterRecord(input)), reviseBudget: (id, version, amount, reason) => run(() => repository.reviseBudget(id, version, amount, reason)), saveThreshold: (id, warning, critical) => run(() => repository.saveThreshold(id, warning, critical)), uploadImport: (type, file, clean) => run(() => repository.uploadImport(type, file, clean)), confirmImport: (id, version) => run(() => repository.confirmImport(id, version)), reset: () => run(() => repository.reset()) }), [error, loading, repository, run, state]);
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
export function useAdmin() { const value = useContext(AdminContext); if (!value) throw new Error("useAdmin harus digunakan di dalam AdminProvider."); return value; }
