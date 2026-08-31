import type { AdminState, ImportResourceType, InstitutionConfig, MasterKind } from "../domain/types";

export interface AdminRepository {
  getState(): Promise<AdminState>;
  saveInstitution(input: InstitutionConfig): Promise<AdminState>;
  toggleOrganization(id: string): Promise<AdminState>;
  updateUser(id: string, input: { role?: "SATKER" | "PIMPINAN" | "ADMIN"; scopeIds?: string[]; active?: boolean }): Promise<AdminState>;
  transitionPeriod(id: string, action: "OPEN" | "CLOSE" | "REOPEN", reason?: string): Promise<AdminState>;
  addMasterRecord(input: { kind: MasterKind; code: string; name: string }): Promise<AdminState>;
  reviseBudget(id: string, expectedVersion: number, amount: number, reason: string): Promise<AdminState>;
  saveThreshold(id: string, warningGap: number, criticalGap: number): Promise<AdminState>;
  uploadImport(resourceType: ImportResourceType, fileName: string, clean?: boolean): Promise<AdminState>;
  confirmImport(id: string, previewVersion: string): Promise<AdminState>;
  reset(): Promise<AdminState>;
}
