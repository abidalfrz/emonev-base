"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createAdminRepository } from "../services/create-admin-repository";
import type { AdminState, ImportJob, ImportListQuery, ImportListResult, ImportResourceType, InstitutionConfig, MasterRecordInput, UserAccessUpdateInput } from "../domain/types";

interface AdminContextValue { state: AdminState | null; loading: boolean; error: string | null; saveInstitution(input: InstitutionConfig): Promise<void>; toggleOrganization(id: string): Promise<void>; updateUser(id: string, input: UserAccessUpdateInput): Promise<void>; transitionPeriod(id: string, action: "OPEN" | "CLOSE" | "REOPEN", reason?: string): Promise<void>; addMasterRecord(input: MasterRecordInput): Promise<void>; uploadImport(resourceType: ImportResourceType, fileName: File | string, clean?: boolean): Promise<ImportJob>; listImports(query?: ImportListQuery): Promise<ImportListResult>; getImport(id: string): Promise<ImportJob>; downloadImportTemplate(): Promise<{ blob: Blob; fileName: string }>; confirmImport(id: string, previewVersion: string): Promise<ImportJob>; reset(): Promise<void>; }
const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(() => createAdminRepository(), []);
  const [state, setState] = useState<AdminState | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  useEffect(() => { let active = true; repository.getState().then((data) => { if (active) setState(data); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Data Admin gagal dimuat."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [repository]);
  const run = useCallback(async (operation: () => Promise<AdminState>) => { setError(null); try { const next = await operation(); setState(next); return next; } catch (reason) { setError(reason instanceof Error ? reason.message : "Aksi Admin gagal diproses."); throw reason; } }, []);
  const value = useMemo<AdminContextValue>(() => ({
    state,
    loading,
    error,
    saveInstitution: async (input) => { await run(() => repository.saveInstitution(input)); },
    toggleOrganization: async (id) => { await run(() => repository.toggleOrganization(id)); },
    updateUser: async (id, input) => { await run(() => repository.updateUser(id, input)); },
    transitionPeriod: async (id, action, reason) => { await run(() => repository.transitionPeriod(id, action, reason)); },
    addMasterRecord: async (input) => { await run(() => repository.addMasterRecord(input)); },
    uploadImport: async (type, file, clean) => {
      const next = await run(() => repository.uploadImport(type, file, clean));
      const job = next.imports[0];
      if (!job) throw new Error("Preview import tidak ditemukan setelah upload.");
      return job;
    },
    listImports: (query) => repository.listImports(query),
    getImport: (id) => repository.getImport(id),
    downloadImportTemplate: () => repository.downloadImportTemplate(),
    confirmImport: async (id, version) => {
      const next = await run(() => repository.confirmImport(id, version));
      const job = next.imports.find((item) => item.id === id);
      if (!job) throw new Error("Hasil import tidak ditemukan setelah konfirmasi.");
      return job;
    },
    reset: async () => { await run(() => repository.reset()); },
  }), [error, loading, repository, run, state]);
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
export function useAdmin() { const value = useContext(AdminContext); if (!value) throw new Error("useAdmin harus digunakan di dalam AdminProvider."); return value; }
