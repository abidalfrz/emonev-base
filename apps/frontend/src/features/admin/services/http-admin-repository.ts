import type { AdminOrganization, ImportJob, ImportResourceType, MasterRecord, MasterRecordInput } from "../domain/types";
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
interface ApiImportJob { id: string; fileName: string; status: string; previewVersion: string; sections: ApiImportSection[]; rows?: ImportJob["rows"]; createdAt: string; }

export class HttpAdminRepository extends MockAdminRepository {
  private imports: ImportJob[] = [];
  constructor(private readonly baseUrl: string) { super(); }

  override async getState() {
    const base = await super.getState();
    const response = await fetch(`${this.baseUrl}/admin/master-data`, { credentials: "include" });
    if (!response.ok) throw new Error(await this.errorMessage(response, "Master data gagal dimuat."));
    const body = await response.json();
    return { ...base, organizations: body.data.organizations as AdminOrganization[], masterRecords: body.data.masterRecords as MasterRecord[], imports: structuredClone(this.imports) };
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
    this.imports = [job, ...this.imports.filter((entry) => entry.id !== job.id)];
    return this.getState();
  }

  override async confirmImport(id: string, previewVersion: string) {
    const response = await fetch(`${this.baseUrl}/admin/imports/${id}/confirm`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ previewVersion }) });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? "Konfirmasi import gagal.");
    const current = this.imports.find((entry) => entry.id === id);
    const next = this.mapJob(body.data as ApiImportJob, current?.resourceType ?? "FULL_WORKBOOK", true);
    this.imports = this.imports.map((entry) => entry.id === id ? next : entry);
    return this.getState();
  }

  private mapJob(input: ApiImportJob, resourceType: ImportResourceType, confirmed = false): ImportJob {
    const rows = input.rows ?? input.sections.flatMap((section) => (section.errors ?? []).map((error) => ({ rowNumber: error.rowNumber, sheet: section.name, action: "INVALID" as const, valid: false, values: { sheet: section.name }, errors: [{ rowNumber: error.rowNumber, field: error.field, problem: error.problem, expectedCorrection: error.expectedCorrection }] })));
    const totalRows = input.sections.reduce((sum, section) => sum + section.totalRows, 0);
    const errorRows = input.sections.reduce((sum, section) => sum + section.errorRows, 0);
    return { id: input.id, resourceType, fileName: input.fileName, status: confirmed ? (input.status as ImportJob["status"]) : input.status === "FAILED" ? "FAILED" : "READY_FOR_PREVIEW", totalRows, validRows: Math.max(0, totalRows - errorRows), errorRows, duplicateRows: 0, previewVersion: input.previewVersion, rows, sections: input.sections, createdAt: input.createdAt };
  }

  private async errorMessage(response: Response, fallback: string) {
    try { const body = await response.json(); return body?.error?.message ?? fallback; } catch { return fallback; }
  }
}
