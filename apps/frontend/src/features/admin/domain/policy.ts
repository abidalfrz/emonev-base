import { DomainPreviewError } from "@/features/monitoring/domain/policy";
import type { Role } from "@/features/auth/domain";
import type { AdminBudget, AdminOrganization, AdminPeriod, AdminTarget, BudgetCreateInput, BudgetVersion, ImportJob, InstitutionConfig, MasterRecord, MasterRecordInput, SeverityThreshold, TargetCreateInput } from "./types";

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

export function resolveUserOrganizationAccess(
  role: Role,
  requestedScopeIds: string[] | undefined,
  organizations: AdminOrganization[],
) {
  if (role !== "SATKER") {
    const institution = organizations.find(
      (organization) => organization.parentId === null && organization.status === "ACTIVE",
    );
    if (!institution) {
      throw new DomainPreviewError(
        "RESOURCE_NOT_FOUND",
        "Institution aktif tidak ditemukan untuk scope otomatis.",
      );
    }
    return { scopeIds: [institution.id], scopeMode: "SELF_AND_DESCENDANTS" as const };
  }

  if (requestedScopeIds?.length !== 1) {
    throw new DomainPreviewError(
      "VALIDATION_FAILED",
      "Satker wajib memiliki tepat satu scope OPD.",
    );
  }
  const organization = organizations.find(
    (item) => item.id === requestedScopeIds[0] && item.label === "OPD" && item.status === "ACTIVE",
  );
  if (!organization) {
    throw new DomainPreviewError(
      "ORGANIZATION_SCOPE_DENIED",
      "Scope Satker harus berupa OPD aktif.",
    );
  }
  return { scopeIds: [organization.id], scopeMode: "SELF" as const };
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
  const version: BudgetVersion = { versionNumber: current.versionNumber + 1, amount, effectiveAt: now.slice(0, 10), reason: reason.trim(), createdBy: "Arif Pratama", createdAt: now };
  return { ...budget, versions: [...budget.versions, version] };
}

export function validateBudgetCreate(input: BudgetCreateInput) {
  if (!input.organizationId || !input.fiscalYearId || !input.activityId || !input.subactivityId) {
    throw new DomainPreviewError(
      "VALIDATION_FAILED",
      "OPD, tahun anggaran, kegiatan, dan subkegiatan wajib dipilih.",
    );
  }
  if (!Number.isFinite(input.amount) || input.amount < 0) {
    throw new DomainPreviewError(
      "VALIDATION_FAILED",
      "Nilai pagu harus nol atau lebih besar.",
    );
  }
  if (input.currency !== "IDR") {
    throw new DomainPreviewError("VALIDATION_FAILED", "Currency baseline harus IDR.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveAt)) {
    throw new DomainPreviewError(
      "VALIDATION_FAILED",
      "Tanggal berlaku pagu wajib diisi.",
    );
  }
  if (!input.reason.trim()) {
    throw new DomainPreviewError(
      "VALIDATION_FAILED",
      "Alasan penetapan pagu wajib diisi.",
    );
  }
  if (input.reason.trim().length > 1000) {
    throw new DomainPreviewError(
      "VALIDATION_FAILED",
      "Alasan penetapan pagu maksimal 1000 karakter.",
    );
  }
}

export function updateTarget(
  target: AdminTarget,
  expectedVersion: number,
  value: number,
  reason: string,
): AdminTarget {
  if (target.version !== expectedVersion) {
    throw new DomainPreviewError(
      "CONCURRENCY_CONFLICT",
      "Versi target telah berubah. Muat ulang sebelum memperbarui target.",
    );
  }
  if (!Number.isFinite(value) || value < 0) {
    throw new DomainPreviewError(
      "VALIDATION_FAILED",
      "Nilai target harus nol atau lebih besar.",
    );
  }
  if (reason.trim().length < 10) {
    throw new DomainPreviewError(
      "VALIDATION_FAILED",
      "Alasan perubahan target minimal 10 karakter.",
    );
  }
  return { ...target, value, version: target.version + 1 };
}

export function validateTargetCreate(input: TargetCreateInput) {
  if (!input.organizationId || !input.activityId || !input.indicatorId || !input.fiscalYearId) {
    throw new DomainPreviewError("VALIDATION_FAILED", "OPD, kegiatan, indikator, dan tahun anggaran wajib dipilih.");
  }
  if (input.horizon === "PERIOD" && (!input.periodId || !input.valueType)) {
    throw new DomainPreviewError("VALIDATION_FAILED", "Periode dan sifat nilai wajib dipilih untuk target periodik.");
  }
  if (input.horizon === "ANNUAL" && (input.periodId || input.valueType)) {
    throw new DomainPreviewError("VALIDATION_FAILED", "Target tahunan tidak boleh memiliki periode atau sifat nilai.");
  }
  if (!Number.isFinite(input.value) || input.value < 0) {
    throw new DomainPreviewError("VALIDATION_FAILED", "Nilai target harus nol atau lebih besar.");
  }
  if (input.dimension === "FINANCIAL" && input.value > 100) {
    throw new DomainPreviewError("VALIDATION_FAILED", "Target penyerapan keuangan tidak boleh melebihi 100%.");
  }
}

export function isOrganizationScopedMasterKind(kind: MasterRecord["kind"]) {
  return !["UNIT", "FUNDING_SOURCE"].includes(kind);
}

export function validateMasterRecord(record: MasterRecordInput) {
  if (!record.code.trim()) throw new DomainPreviewError("VALIDATION_FAILED", "Kode master data wajib diisi.");
  if (record.name.trim().length < 3) throw new DomainPreviewError("VALIDATION_FAILED", "Nama master data minimal 3 karakter.");
  if (isOrganizationScopedMasterKind(record.kind) && !record.organizationId) throw new DomainPreviewError("VALIDATION_FAILED", "Pilih OPD sebelum menambahkan master data.");
  if (["ACTIVITY", "SUBACTIVITY", "MEASURE", "INDICATOR"].includes(record.kind) && !record.parentId) throw new DomainPreviewError("VALIDATION_FAILED", "Pilih data induk sebelum menambahkan master data.");
}

export function updateThreshold(
  threshold: SeverityThreshold,
  expectedVersion: number,
  warningGap: number,
  criticalGap: number,
  effectiveFrom: string,
  reason: string,
) {
  if (threshold.version !== expectedVersion) throw new DomainPreviewError("CONCURRENCY_CONFLICT", "Versi threshold telah berubah. Muat ulang sebelum menyimpan.");
  if (warningGap < 0 || criticalGap < 0 || criticalGap <= warningGap) throw new DomainPreviewError("VALIDATION_FAILED", "Critical gap harus lebih besar daripada warning gap dan keduanya tidak boleh negatif.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) throw new DomainPreviewError("VALIDATION_FAILED", "Tanggal berlaku threshold wajib diisi.");
  if (reason.trim().length < 10) throw new DomainPreviewError("VALIDATION_FAILED", "Alasan perubahan threshold minimal 10 karakter.");
  return { ...threshold, warningGap, criticalGap, effectiveFrom, version: threshold.version + 1, updatedAt: new Date().toISOString() };
}

export function canConfirmImport(job: ImportJob) { return job.status === "READY_FOR_PREVIEW" && job.validRows > 0; }
