import { DomainPreviewError } from "@/features/monitoring/domain/policy";
import { adminFixture } from "../data/mock-admin";
import { canConfirmImport, resolveUserOrganizationAccess, reviseBudget, transitionPeriod, updateTarget, updateThreshold, validateBudgetCreate, validateInstitution, validateMasterRecord, validateTargetCreate } from "../domain/policy";
import type { AdminState, AuditEvent, BudgetCreateInput, ImportListQuery, ImportResourceType, InstitutionConfig, MasterKind, MasterRecordInput, TargetCreateInput, UserAccessUpdateInput } from "../domain/types";
import type { AdminRepository } from "./admin-repository";

const storageKey = "e-monev:admin:v7";
const cloneFixture = () => structuredClone(adminFixture);

export class MockAdminRepository implements AdminRepository {
  private state = cloneFixture();
  constructor() { if (typeof window !== "undefined") { const stored = window.localStorage.getItem(storageKey); if (stored) { try { this.state = JSON.parse(stored) as AdminState; } catch { window.localStorage.removeItem(storageKey); } } } }
  private persist() { if (typeof window !== "undefined") window.localStorage.setItem(storageKey, JSON.stringify(this.state)); }
  private event(action: string, entityType: string, entityId: string, previousValue: Record<string, unknown> | null, newValue: Record<string, unknown> | null, reason?: string): AuditEvent { const now = new Date().toISOString(); return { id: crypto.randomUUID(), occurredAt: now, actorType: "USER", actor: "Rina Wulandari", action, entityType, entityId, previousValue, newValue, reason, requestId: crypto.randomUUID() }; }
  private commit(next: AdminState) { this.state = next; this.persist(); return structuredClone(this.state); }
  async getState() { return structuredClone(this.state); }
  async listImports(query: ImportListQuery = {}) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
    const search = query.search?.trim().toLocaleLowerCase("id-ID") ?? "";
    const filtered = this.state.imports
      .filter((job) => !search || job.fileName.toLocaleLowerCase("id-ID").includes(search))
      .filter((job) => !query.status || job.status === query.status)
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
    const totalItems = filtered.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
    const start = (page - 1) * pageSize;
    return { items: structuredClone(filtered.slice(start, start + pageSize)), page, pageSize, totalItems, totalPages };
  }
  async getImport(id: string) {
    const job = this.state.imports.find((item) => item.id === id);
    if (!job) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Import tidak ditemukan.");
    return structuredClone(job);
  }
  async saveInstitution(input: InstitutionConfig) { const errors = validateInstitution(input); if (Object.keys(errors).length) throw new DomainPreviewError("VALIDATION_FAILED", Object.values(errors)[0]); const next = { ...input, version: this.state.institution.version + 1 }; return this.commit({ ...this.state, institution: next, auditEvents: [this.event("INSTITUTION_PROFILE_UPDATED", "Institution", "org-root", this.state.institution as unknown as Record<string, unknown>, next as unknown as Record<string, unknown>), ...this.state.auditEvents] }); }
  async toggleOrganization(id: string) { const current = this.state.organizations.find((item) => item.id === id); if (!current) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Organization tidak ditemukan."); if (current.parentId === null) throw new DomainPreviewError("VALIDATION_FAILED", "Institution root tidak dapat dinonaktifkan."); const status = current.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"; return this.commit({ ...this.state, organizations: this.state.organizations.map((item) => item.id === id ? { ...item, status } : item), auditEvents: [this.event(`ORGANIZATION_${status === "ACTIVE" ? "ACTIVATED" : "DEACTIVATED"}`, "Organization", id, { status: current.status }, { status }), ...this.state.auditEvents] }); }
  async updateUser(id: string, input: UserAccessUpdateInput) {
    const current = this.state.users.find((item) => item.id === id);
    if (!current) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "User tidak ditemukan.");
    const role = input.role ?? current.role;
    const access = resolveUserOrganizationAccess(
      role,
      input.scopeIds ?? current.scopeIds,
      this.state.organizations,
    );
    const next = {
      ...current,
      role,
      ...access,
      status: input.active === undefined
        ? current.status
        : input.active
          ? "ACTIVE" as const
          : "INACTIVE" as const,
    };
    return this.commit({
      ...this.state,
      users: this.state.users.map((item) => item.id === id ? next : item),
      auditEvents: [
        this.event(
          "USER_ACCESS_UPDATED",
          "User",
          id,
          { role: current.role, scopeIds: current.scopeIds, scopeMode: current.scopeMode, status: current.status },
          { role: next.role, scopeIds: next.scopeIds, scopeMode: next.scopeMode, status: next.status },
        ),
        ...this.state.auditEvents,
      ],
    });
  }
  async transitionPeriod(id: string, action: "OPEN" | "CLOSE" | "REOPEN", reason?: string) { const current = this.state.periods.find((item) => item.id === id); if (!current) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Period tidak ditemukan."); const next = transitionPeriod(current, action, reason); return this.commit({ ...this.state, periods: this.state.periods.map((item) => item.id === id ? next : item), auditEvents: [this.event(`PERIOD_${action === "CLOSE" ? "CLOSED" : action === "REOPEN" ? "REOPENED" : "OPENED"}`, "Period", id, { state: current.state }, { state: next.state }, reason), ...this.state.auditEvents] }); }
  async addMasterRecord(input: MasterRecordInput) {
    validateMasterRecord(input);
    if (input.organizationId && !this.state.organizations.some((item) => item.id === input.organizationId && item.label === "OPD")) throw new DomainPreviewError("ORGANIZATION_SCOPE_DENIED", "OPD tidak ditemukan dalam scope administrasi.");
    const parent = input.parentId ? this.state.masterRecords.find((item) => item.id === input.parentId) : undefined;
    if (input.parentId && (!parent || parent.organizationId !== input.organizationId)) throw new DomainPreviewError("VALIDATION_FAILED", "Data induk tidak berada pada OPD yang dipilih.");
    const expectedParentKinds: Partial<Record<MasterKind, MasterKind>> = { ACTIVITY: "PROGRAM", SUBACTIVITY: "ACTIVITY", MEASURE: "SUBACTIVITY", INDICATOR: "MEASURE" };
    const expectedParentKind = expectedParentKinds[input.kind];
    if (parent && parent.kind !== expectedParentKind) throw new DomainPreviewError("VALIDATION_FAILED", "Jenis data induk tidak sesuai dengan hierarki master data.");
    const duplicate = this.state.masterRecords.some((item) => item.kind === input.kind
      && item.organizationId === input.organizationId
      && item.code.toLocaleLowerCase("id-ID") === input.code.trim().toLocaleLowerCase("id-ID"));
    if (duplicate) throw new DomainPreviewError("DUPLICATE_RESOURCE", "Kode sudah digunakan pada jenis master data dan OPD tersebut.");
    const record = { id: crypto.randomUUID(), ...input, code: input.code.trim(), name: input.name.trim(), status: "ACTIVE" as const };
    return this.commit({ ...this.state, masterRecords: [...this.state.masterRecords, record], auditEvents: [this.event("MASTER_DATA_CREATED", input.kind, record.id, null, record), ...this.state.auditEvents] });
  }
  async createTarget(input: TargetCreateInput) {
    validateTargetCreate(input);
    const organization = this.state.organizations.find((item) => item.id === input.organizationId && item.label === "OPD" && item.status === "ACTIVE");
    const activity = this.state.masterRecords.find((item) => item.id === input.activityId && item.kind === "ACTIVITY" && item.organizationId === input.organizationId && item.status === "ACTIVE");
    const indicator = this.state.masterRecords.find((item) => item.id === input.indicatorId && item.kind === "INDICATOR" && item.organizationId === input.organizationId && item.dimension === input.dimension && item.status === "ACTIVE");
    const fiscalYear = this.state.fiscalYears.find((item) => item.id === input.fiscalYearId);
    const period = input.periodId ? this.state.periods.find((item) => item.id === input.periodId && item.fiscalYearId === input.fiscalYearId) : undefined;
    const indicatorParent = indicator ? this.state.masterRecords.find((item) => item.id === indicator.parentId) : undefined;
	const indicatorSubactivity = indicatorParent?.kind === "MEASURE"
	  ? this.state.masterRecords.find((item) => item.id === indicatorParent.parentId)
	  : indicatorParent;
    if (!organization || !activity || !indicator || !fiscalYear) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Scope atau referensi target tidak ditemukan.");
    if (input.periodId && !period) throw new DomainPreviewError("VALIDATION_FAILED", "Periode tidak berada pada tahun anggaran yang dipilih.");
    if (!indicatorSubactivity || indicatorSubactivity.parentId !== activity.id) throw new DomainPreviewError("VALIDATION_FAILED", "Indikator tidak berada di bawah kegiatan yang dipilih.");
    const duplicate = this.state.targets.some((target) => target.organizationId === input.organizationId
      && target.indicatorId === input.indicatorId
      && target.fiscalYearId === input.fiscalYearId
      && target.periodId === input.periodId
      && target.dimension === input.dimension
      && target.valueType === input.valueType);
    if (duplicate) throw new DomainPreviewError("DUPLICATE_RESOURCE", "Target untuk indikator, periode, dan sifat nilai tersebut sudah tersedia.");
    const target = {
      id: crypto.randomUUID(),
      ...input,
      organization: organization.name,
      activity: activity.name,
      indicator: indicator.name,
      period: period?.name ?? null,
      version: 1,
    };
    return this.commit({ ...this.state, targets: [...this.state.targets, target], auditEvents: [{ ...this.event("TARGET_CREATED", "Target", target.id, null, target), actor: "Arif Pratama" }, ...this.state.auditEvents] });
  }
  async updateTarget(id: string, expectedVersion: number, value: number, reason: string) { const current = this.state.targets.find((item) => item.id === id); if (!current) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Target tidak ditemukan."); const next = updateTarget(current, expectedVersion, value, reason); return this.commit({ ...this.state, targets: this.state.targets.map((item) => item.id === id ? next : item), auditEvents: [{ ...this.event("TARGET_UPDATED", "Target", id, { value: current.value, version: current.version }, { value: next.value, version: next.version }, reason), actor: "Arif Pratama" }, ...this.state.auditEvents] }); }
  async createBudget(input: BudgetCreateInput) {
    validateBudgetCreate(input);
    const organization = this.state.organizations.find((item) => item.id === input.organizationId && item.label === "OPD" && item.status === "ACTIVE");
    const fiscalYear = this.state.fiscalYears.find((item) => item.id === input.fiscalYearId);
    const activity = this.state.masterRecords.find((item) => item.id === input.activityId && item.kind === "ACTIVITY" && item.organizationId === input.organizationId && item.status === "ACTIVE");
    const subactivity = this.state.masterRecords.find((item) => item.id === input.subactivityId && item.kind === "SUBACTIVITY" && item.parentId === input.activityId && item.organizationId === input.organizationId && item.status === "ACTIVE");
    const fundingSource = input.fundingSourceId
      ? this.state.masterRecords.find((item) => item.id === input.fundingSourceId && item.kind === "FUNDING_SOURCE" && item.status === "ACTIVE")
      : undefined;
    if (!organization || !fiscalYear || !activity) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Scope atau referensi pagu tidak ditemukan.");
    if (!subactivity) throw new DomainPreviewError("VALIDATION_FAILED", "Subkegiatan tidak berada di bawah kegiatan yang dipilih.");
    if (input.fundingSourceId && !fundingSource) throw new DomainPreviewError("VALIDATION_FAILED", "Sumber dana aktif tidak ditemukan.");
    if (input.effectiveAt < fiscalYear.startDate || input.effectiveAt > fiscalYear.endDate) throw new DomainPreviewError("VALIDATION_FAILED", "Tanggal berlaku harus berada dalam tahun anggaran yang dipilih.");
    const duplicate = this.state.budgets.some((budget) => budget.organizationId === input.organizationId
      && budget.fiscalYearId === input.fiscalYearId
      && budget.activityId === input.activityId
      && budget.subactivityId === input.subactivityId);
    if (duplicate) throw new DomainPreviewError("DUPLICATE_RESOURCE", "Pagu untuk kegiatan atau subkegiatan tersebut sudah tersedia pada tahun anggaran ini. Buat revisi pada pagu yang ada.");
    const now = new Date().toISOString();
    const budget = {
      id: crypto.randomUUID(),
      organizationId: organization.id,
      organization: organization.name,
      fiscalYearId: fiscalYear.id,
      fiscalYear: fiscalYear.year,
      activityId: activity.id,
      activity: activity.name,
      subactivityId: subactivity.id,
      subactivity: subactivity.name,
      currency: input.currency,
      fundingSourceId: fundingSource?.id ?? null,
      fundingSource: fundingSource?.code ?? "Tanpa sumber dana",
      versions: [{
        versionNumber: 1,
        amount: input.amount,
        effectiveAt: input.effectiveAt,
        reason: input.reason.trim(),
        createdBy: "Arif Pratama",
        createdAt: now,
      }],
    };
    return this.commit({
      ...this.state,
      budgets: [...this.state.budgets, budget],
      auditEvents: [{ ...this.event("BUDGET_CREATED", "Budget", budget.id, null, budget, input.reason.trim()), actor: "Arif Pratama" }, ...this.state.auditEvents],
    });
  }
  async reviseBudget(id: string, expectedVersion: number, amount: number, reason: string) { const current = this.state.budgets.find((item) => item.id === id); if (!current) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Budget tidak ditemukan."); const next = reviseBudget(current, expectedVersion, amount, reason); return this.commit({ ...this.state, budgets: this.state.budgets.map((item) => item.id === id ? next : item), auditEvents: [this.event("BUDGET_REVISED", "Budget", id, { versionNumber: expectedVersion, amount: current.versions.at(-1)?.amount }, { versionNumber: next.versions.at(-1)?.versionNumber, amount }, reason), ...this.state.auditEvents] }); }
  async saveThreshold(id: string, expectedVersion: number, warningGap: number, criticalGap: number, effectiveFrom: string, reason: string) { const current = this.state.thresholds.find((item) => item.id === id); if (!current) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Threshold tidak ditemukan."); const next = updateThreshold(current, expectedVersion, warningGap, criticalGap, effectiveFrom, reason); return this.commit({ ...this.state, thresholds: this.state.thresholds.map((item) => item.id === id ? next : item), auditEvents: [{ ...this.event("SEVERITY_THRESHOLD_UPDATED", "SeverityThreshold", id, { warningGap: current.warningGap, criticalGap: current.criticalGap, effectiveFrom: current.effectiveFrom, version: current.version }, { warningGap, criticalGap, effectiveFrom, version: next.version }, reason), actor: "Arif Pratama" }, ...this.state.auditEvents] }); }
  async uploadImport(resourceType: ImportResourceType, file: File | string, clean = false) { const fileName = typeof file === "string" ? file : file.name; if (!/\.(csv|xlsx)$/i.test(fileName)) throw new DomainPreviewError("VALIDATION_FAILED", "File import harus berformat CSV atau XLSX."); const rows = clean ? [{ rowNumber: 2, valid: true, values: { code: "PRG-100", name: "Program Ketahanan Pangan" }, errors: [] }, { rowNumber: 3, valid: true, values: { code: "PRG-101", name: "Program Pengendalian Inflasi" }, errors: [] }] : [{ rowNumber: 2, valid: true, values: { code: "PRG-100", name: "Program Ketahanan Pangan" }, errors: [] }, { rowNumber: 3, valid: false, values: { code: "", name: "Program tanpa kode" }, errors: [{ rowNumber: 3, field: "code", problem: "Nilai wajib kosong", expectedCorrection: "Isi kode unik, misalnya PRG-101" }] }, { rowNumber: 4, valid: false, values: { code: "1.02.01", name: "Duplikat program" }, errors: [{ rowNumber: 4, field: "code", problem: "Kode sudah tersedia", expectedCorrection: "Gunakan kode lain atau perbarui data melalui menu Master Data" }] }]; const job = { id: crypto.randomUUID(), resourceType, fileName, status: "READY_FOR_PREVIEW" as const, totalRows: rows.length, validRows: rows.filter((row) => row.valid).length, errorRows: rows.filter((row) => !row.valid).length, duplicateRows: clean ? 0 : 1, previewVersion: crypto.randomUUID(), rows, createdBy: "admin-demo", createdAt: new Date().toISOString() }; return this.commit({ ...this.state, imports: [job, ...this.state.imports] }); }
  async downloadImportTemplate(): Promise<{ blob: Blob; fileName: string }> { throw new DomainPreviewError("PREVIEW_ONLY", "Download template tersedia pada mode backend HTTP."); }
  async confirmImport(id: string, previewVersion: string) { const current = this.state.imports.find((item) => item.id === id); if (!current) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Import job tidak ditemukan."); if (current.previewVersion !== previewVersion) throw new DomainPreviewError("CONCURRENCY_CONFLICT", "Preview import telah berubah. Jalankan validasi ulang."); if (!canConfirmImport(current)) throw new DomainPreviewError("VALIDATION_FAILED", "Tidak ada baris valid yang dapat diimpor."); const next = { ...current, status: "AWAITING_APPROVAL" as const }; return this.commit({ ...this.state, imports: this.state.imports.map((item) => item.id === id ? next : item), auditEvents: [this.event("IMPORT_CONFIRMED", "ImportJob", id, { status: current.status }, { status: next.status, importedRows: next.validRows }), ...this.state.auditEvents] }); }
  async reset() { return this.commit(cloneFixture()); }
}
