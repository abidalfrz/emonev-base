import { previewUsers } from "@/features/auth/domain";
import { reportJobs, reportRows } from "../data/mock-reporting";
import { assertOfficialReport, assertReportScope, filterReportRows, officialEligibleRows, scopeReportRows } from "../domain/policy";
import type { ReportJob } from "../domain/types";
import type { ReportingRepository, ReportingState } from "./reporting-repository";

export class MockReportingRepository implements ReportingRepository {
  private state: ReportingState = { rows: structuredClone(reportRows), jobs: structuredClone(reportJobs) };
  async getState() { return structuredClone(this.state); }
  async generate(input: Parameters<ReportingRepository["generate"]>[0]) {
    assertReportScope(input.role, input.filter);
    const scopedRows = scopeReportRows(this.state.rows, input.role);
    const rows = input.official ? officialEligibleRows(scopedRows, input.filter) : filterReportRows(scopedRows, input.filter);
    if (input.official) assertOfficialReport(input.role, rows);
    const now = new Date().toISOString();
    const job: ReportJob = { id: crypto.randomUUID(), requestedByRole: input.role, type: "CONSOLIDATED", official: input.official, format: input.format, status: "COMPLETED", filter: input.filter, recordCount: rows.length, createdAt: now, snapshot: input.official ? { sourceIds: rows.map((x) => x.id), budgetVersions: rows.map((x) => x.budgetVersion), generatedAt: now, generatedBy: previewUsers[input.role].name, role: input.role, templateVersion: "official-v1.0", checksum: `sha256:${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}` } : null };
    this.state = { ...this.state, jobs: [job, ...this.state.jobs] };
    return structuredClone(this.state);
  }
}
