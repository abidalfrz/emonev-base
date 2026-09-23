import type { AdminBudget, AdminOrganization, AdminTarget, ImportJob, ImportListQuery, ImportResourceType, MasterRecord, MasterRecordInput } from "../domain/types";
import { MockAdminRepository } from "./mock-admin-repository";

interface ApiImportSection {
  name: string;
  status: string;
  totalRows: number;
  validRows: number;
  warningRows: number;
  errorRows: number;
  errors?: Array<{ rowNumber: number; field: string; problem: string; expectedCorrection: string }>;
}
interface ApiImportJob { id: string; resourceType?: ImportResourceType; fileName: string; status: string; totalRows?: number; validRows?: number; errorRows?: number; duplicateRows?: number; previewVersion: string; sections?: ApiImportSection[]; rows?: ImportJob["rows"]; createdBy?: string; createdAt: string; }
interface ApiTarget { id: string; organizationId: string; indicatorId: string; indicatorCode: string; fiscalYearId: string; targetHorizon: "ANNUAL" | "PERIOD"; periodId?: string; dimension: "PERFORMANCE" | "FINANCIAL"; valueType?: "PERIODIC" | "CUMULATIVE"; value: string; version: number; }
interface ApiBudgetVersion { versionNumber: number; amount: number; effectiveAt: string; reason: string; createdBy: string; createdAt: string; }
interface ApiBudget { id: string; organizationId: string; fiscalYearId: string; activityCode: string; subactivityId: string; subactivityCode: string; versions: ApiBudgetVersion[]; }

export class HttpAdminRepository extends MockAdminRepository {
  private imports: ImportJob[] = [];
  constructor(
    private readonly baseUrl: string,
    private readonly includeImports = true,
  ) { super(); }

  override async getState() {
    const base = await super.getState();
    const [response, imports] = await Promise.all([
      fetch(`${this.baseUrl}/admin/master-data`, { credentials: "include" }),
      this.includeImports
        ? this.listImports({ pageSize: 100 })
        : Promise.resolve({ items: [], page: 1, pageSize: 100, totalItems: 0, totalPages: 0 }),
    ]);
    if (!response.ok) throw new Error(await this.errorMessage(response, "Master data gagal dimuat."));
    const body = await response.json();
    const organizations = body.data.organizations as AdminOrganization[];
    const masterRecords = body.data.masterRecords as MasterRecord[];
    const organizationById = new Map(organizations.map((item) => [item.id, item]));
    const masterById = new Map(masterRecords.map((item) => [item.id, item]));
    const masterByCode = new Map(masterRecords.map((item) => [`${item.kind}:${item.code}`, item]));
    const targets = ((body.data.targets ?? []) as ApiTarget[]).map<AdminTarget>((target) => {
      const indicator = masterById.get(target.indicatorId) ?? masterByCode.get(`INDICATOR:${target.indicatorCode}`);
      const measure = indicator?.parentId ? masterById.get(indicator.parentId) : undefined;
      const subactivity = measure?.parentId ? masterById.get(measure.parentId) : undefined;
      const activity = subactivity?.parentId ? masterById.get(subactivity.parentId) : undefined;
      return { id: target.id, organizationId: target.organizationId, organization: organizationById.get(target.organizationId)?.name ?? target.organizationId, activityId: activity?.id ?? "", activity: activity?.name ?? "Kegiatan tidak ditemukan", indicatorId: target.indicatorId, indicator: indicator?.name ?? target.indicatorCode, fiscalYearId: target.fiscalYearId, horizon: target.targetHorizon, periodId: target.periodId ?? null, period: target.periodId?.replace(/^period-/, "").toUpperCase() ?? null, dimension: target.dimension, valueType: target.valueType ?? null, value: Number(target.value), version: target.version };
    });
    const budgets = ((body.data.budgets ?? []) as ApiBudget[]).map<AdminBudget>((budget) => ({ id: budget.id, organizationId: budget.organizationId, organization: organizationById.get(budget.organizationId)?.name ?? budget.organizationId, fiscalYearId: budget.fiscalYearId, fiscalYear: Number(budget.fiscalYearId.replace(/^fy-/, "")), activityId: masterByCode.get(`ACTIVITY:${budget.activityCode}`)?.id ?? "", activity: masterByCode.get(`ACTIVITY:${budget.activityCode}`)?.name ?? budget.activityCode, subactivityId: budget.subactivityId || null, subactivity: masterById.get(budget.subactivityId)?.name ?? budget.subactivityCode, currency: "IDR", fundingSourceId: null, fundingSource: "APBD", versions: budget.versions }));
    if (this.includeImports) this.imports = imports.items;
    return { ...base, organizations, masterRecords, targets, budgets, imports: structuredClone(this.imports) };
  }

  override async listImports(query: ImportListQuery = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.pageSize) params.set("pageSize", String(query.pageSize));
    if (query.search) params.set("search", query.search);
    if (query.status) params.set("status", query.status);
    const suffix = params.size ? `?${params.toString()}` : "";
    const response = await fetch(`${this.baseUrl}/admin/imports${suffix}`, { credentials: "include" });
    if (!response.ok) throw new Error(await this.errorMessage(response, "Riwayat import gagal dimuat."));
    const body = await response.json();
    return {
      items: (body.data as ApiImportJob[]).map((job) => this.mapJob(job, job.resourceType ?? "FULL_WORKBOOK")),
      page: body.meta.page as number,
      pageSize: body.meta.pageSize as number,
      totalItems: body.meta.totalItems as number,
      totalPages: body.meta.totalPages as number,
    };
  }

  override async getImport(id: string) {
    const response = await fetch(`${this.baseUrl}/admin/imports/${encodeURIComponent(id)}`, { credentials: "include" });
    if (!response.ok) throw new Error(await this.errorMessage(response, "Detail import gagal dimuat."));
    const body = await response.json();
    return this.mapJob(body.data as ApiImportJob, body.data.resourceType ?? "FULL_WORKBOOK");
  }

  override async downloadImportTemplate() {
    const response = await fetch(`${this.baseUrl}/admin/import-templates/full`, { credentials: "include" });
    if (!response.ok) throw new Error(await this.errorMessage(response, "Template gagal diunduh."));
    const contentType = response.headers.get("content-type")?.split(";")[0];
    if (contentType !== "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
      throw new Error("Server tidak mengembalikan file XLSX yang valid.");
    }
    const disposition = response.headers.get("content-disposition") ?? "";
    const match = disposition.match(/filename\*?=(?:UTF-8''|\")?([^";]+)/i);
    const fileName = match?.[1] ? decodeURIComponent(match[1].replace(/"$/, "")) : "e-monev-import-template.xlsx";
    return { blob: await response.blob(), fileName };
  }

  override async addMasterRecord(input: MasterRecordInput) {
    const response = await fetch(`${this.baseUrl}/admin/master-data`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
    if (!response.ok) throw new Error(await this.errorMessage(response, "Master data gagal ditambahkan."));
    return this.getState();
  }

  override async uploadImport(resourceType: ImportResourceType, file: File | string) {
    if (typeof file === "string") throw new Error("Pilih file XLSX untuk upload HTTP.");
    const form = new FormData(); form.append("resourceType", resourceType); form.append("file", file);
    const response = await fetch(`${this.baseUrl}/admin/imports`, { method: "POST", credentials: "include", body: form });
    const body = await response.json();
    if (!response.ok && response.status !== 422) throw new Error(body?.error?.message ?? "Upload import gagal.");
    const job = this.mapJob(body.data as ApiImportJob, resourceType);
    const next = await this.getState();
    this.imports = [job, ...next.imports.filter((entry) => entry.id !== job.id)];
    return { ...next, imports: structuredClone(this.imports) };
  }

  override async confirmImport(id: string, previewVersion: string) {
    const response = await fetch(`${this.baseUrl}/admin/imports/${id}/confirm`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ previewVersion }) });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? "Konfirmasi import gagal.");
    const current = this.imports.find((entry) => entry.id === id);
    const next = this.mapJob(body.data as ApiImportJob, current?.resourceType ?? "FULL_WORKBOOK");
    const state = await this.getState();
    this.imports = state.imports.map((entry) => entry.id === id ? next : entry);
    return { ...state, imports: structuredClone(this.imports) };
  }

  private mapJob(input: ApiImportJob, resourceType: ImportResourceType): ImportJob {
    const sections = input.sections ?? [];
    const rows = input.rows ?? sections.flatMap((section) => (section.errors ?? []).map((error) => ({ rowNumber: error.rowNumber, sheet: section.name, action: "INVALID" as const, valid: false, values: { sheet: section.name }, errors: [{ rowNumber: error.rowNumber, field: error.field, problem: error.problem, expectedCorrection: error.expectedCorrection }] })));
    const totalRows = input.totalRows ?? sections.reduce((sum, section) => sum + section.totalRows, 0);
    const errorRows = input.errorRows ?? sections.reduce((sum, section) => sum + section.errorRows, 0);
    return { id: input.id, resourceType, fileName: input.fileName, status: input.status as ImportJob["status"], totalRows, validRows: input.validRows ?? Math.max(0, totalRows - errorRows), errorRows, duplicateRows: input.duplicateRows ?? 0, previewVersion: input.previewVersion, rows, sections: sections.length ? sections : undefined, createdBy: input.createdBy, createdAt: input.createdAt };
  }

  private async errorMessage(response: Response, fallback: string) {
    try { const body = await response.json(); return body?.error?.message ?? fallback; } catch { return fallback; }
  }
}
