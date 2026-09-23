import type { AdminState, BudgetCreateInput, ImportJob, ImportListQuery, ImportListResult, ImportResourceType, InstitutionConfig, MasterRecordInput, TargetCreateInput, UserAccessUpdateInput } from "../domain/types";

export interface AdminRepository {
  getState(): Promise<AdminState>;
  saveInstitution(input: InstitutionConfig): Promise<AdminState>;
  toggleOrganization(id: string): Promise<AdminState>;
  updateUser(id: string, input: UserAccessUpdateInput): Promise<AdminState>;
  transitionPeriod(id: string, action: "OPEN" | "CLOSE" | "REOPEN", reason?: string): Promise<AdminState>;
  addMasterRecord(input: MasterRecordInput): Promise<AdminState>;
  createTarget(input: TargetCreateInput): Promise<AdminState>;
  createBudget(input: BudgetCreateInput): Promise<AdminState>;
  updateTarget(id: string, expectedVersion: number, value: number, reason: string): Promise<AdminState>;
  reviseBudget(id: string, expectedVersion: number, amount: number, reason: string): Promise<AdminState>;
  saveThreshold(id: string, expectedVersion: number, warningGap: number, criticalGap: number, effectiveFrom: string, reason: string): Promise<AdminState>;
  uploadImport(resourceType: ImportResourceType, fileName: File | string, clean?: boolean): Promise<AdminState>;
  listImports(query?: ImportListQuery): Promise<ImportListResult>;
  getImport(id: string): Promise<ImportJob>;
  downloadImportTemplate(): Promise<{ blob: Blob; fileName: string }>;
  confirmImport(id: string, previewVersion: string): Promise<AdminState>;
  reset(): Promise<AdminState>;
}
