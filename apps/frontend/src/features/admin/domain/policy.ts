import { DomainPreviewError } from "@/features/monitoring/domain/policy";
import type { AdminBudget, AdminOrganization, AdminPeriod, BudgetVersion, ImportJob, InstitutionConfig, MasterRecord, SeverityThreshold } from "./types";

export function validateInstitution(input: InstitutionConfig) {
  const errors: Record<string, string> = {};
  if (input.applicationName.trim().length < 3) errors.applicationName = "Nama aplikasi minimal 3 karakter.";
  if (input.agencyName.trim().length < 5) errors.agencyName = "Nama instansi minimal 5 karakter.";
  if (!/^\S+@\S+\.\S+$/.test(input.email)) errors.email = "Format email tidak valid.";
  if (input.website && !/^https?:\/\//.test(input.website)) errors.website = "Website harus diawali http:// atau https://.";
  return errors;
}

export function assertOrganizationParent(organizations: AdminOrganization[], organizationId: string, parentId: string | null) {
  if (!parentId) return;
  if (organizationId === parentId) throw new DomainPreviewError("VALIDATION_FAILED", "Organization tidak dapat menjadi parent dirinya sendiri.");
  let current = organizations.find((item) => item.id === parentId);
  while (current) {
    if (current.parentId === organizationId) throw new DomainPreviewError("VALIDATION_FAILED", "Perubahan parent membentuk cycle hierarchy.");
    current = organizations.find((item) => item.id === current?.parentId);
  }
}

export function transitionPeriod(period: AdminPeriod, action: "OPEN" | "CLOSE" | "REOPEN", reason?: string): AdminPeriod {
  if (action === "OPEN" && period.state !== "CLOSED") throw new DomainPreviewError("WORKFLOW_TRANSITION_NOT_ALLOWED", "Hanya periode Closed yang dapat dibuka.");
  if (action === "CLOSE" && period.state !== "OPEN") throw new DomainPreviewError("WORKFLOW_TRANSITION_NOT_ALLOWED", "Hanya periode Open yang dapat ditutup.");
  if (action === "REOPEN") {
    if (period.state !== "CLOSED") throw new DomainPreviewError("WORKFLOW_TRANSITION_NOT_ALLOWED", "Hanya periode Closed yang dapat di-reopen.");
    if (!reason?.trim()) throw new DomainPreviewError("VALIDATION_FAILED", "Alasan wajib diisi untuk re-open periode.");
  }
  return { ...period, state: action === "CLOSE" ? "CLOSED" : "OPEN" };
}

export function reviseBudget(budget: AdminBudget, expectedVersion: number, amount: number, reason: string): AdminBudget {
  const current = budget.versions.at(-1)!;
  if (current.versionNumber !== expectedVersion) throw new DomainPreviewError("CONCURRENCY_CONFLICT", "Versi pagu telah berubah. Muat ulang sebelum membuat revisi.");
  if (!Number.isFinite(amount) || amount < 0) throw new DomainPreviewError("VALIDATION_FAILED", "Nilai pagu harus nol atau lebih besar.");
  if (!reason.trim()) throw new DomainPreviewError("VALIDATION_FAILED", "Alasan revisi pagu wajib diisi.");
  const now = new Date().toISOString();
  const version: BudgetVersion = { versionNumber: current.versionNumber + 1, amount, effectiveAt: now.slice(0, 10), reason: reason.trim(), createdBy: "Rina Wulandari", createdAt: now };
  return { ...budget, versions: [...budget.versions, version] };
}

export function validateMasterRecord(record: Pick<MasterRecord, "code" | "name">) {
  if (!record.code.trim()) throw new DomainPreviewError("VALIDATION_FAILED", "Kode master data wajib diisi.");
  if (record.name.trim().length < 3) throw new DomainPreviewError("VALIDATION_FAILED", "Nama master data minimal 3 karakter.");
}

export function updateThreshold(threshold: SeverityThreshold, warningGap: number, criticalGap: number) {
  if (warningGap < 0 || criticalGap < 0 || criticalGap <= warningGap) throw new DomainPreviewError("VALIDATION_FAILED", "Critical gap harus lebih besar daripada warning gap dan keduanya tidak boleh negatif.");
  return { ...threshold, warningGap, criticalGap, updatedAt: new Date().toISOString() };
}

export function canConfirmImport(job: ImportJob) { return job.status === "READY_FOR_PREVIEW" && job.validRows > 0; }
