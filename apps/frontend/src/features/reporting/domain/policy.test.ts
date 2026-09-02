import { describe, expect, it } from "vitest";
import { reportJobs, reportRows } from "../data/mock-reporting";
import { assertOfficialReport, assertReportScope, canGenerateOfficial, effectiveReportFilter, officialEligibleRows, scopeReportRows } from "./policy";

const filter = { organization: "ALL", period: "Triwulan II 2026" };
describe("aturan laporan Phase 5", () => {
  it("seluruh role menggunakan laporan konsolidasi", () => { expect(reportJobs.map((job) => job.type)).toEqual(["CONSOLIDATED", "CONSOLIDATED", "CONSOLIDATED", "CONSOLIDATED"]); });
  it("dataset resmi hanya berisi Verified", () => { const rows = officialEligibleRows(reportRows, filter); expect(rows).toHaveLength(2); expect(rows.every((row) => row.status === "VERIFIED")).toBe(true); });
  it("Pimpinan dan Admin dapat membuat laporan resmi", () => { expect(canGenerateOfficial("PIMPINAN")).toBe(true); expect(canGenerateOfficial("ADMIN")).toBe(true); });
  it("Satker hanya dapat membuat preview", () => { expect(canGenerateOfficial("SATKER")).toBe(false); expect(() => assertOfficialReport("SATKER", officialEligibleRows(reportRows, filter))).toThrow(/kewenangan/); });
  it("laporan resmi tidak dapat dibuat tanpa data eligible", () => { expect(() => assertOfficialReport("ADMIN", [])).toThrow(/Tidak ada data Verified/); });
  it("Satker hanya menerima data Dinas Kesehatan", () => { const rows = scopeReportRows(reportRows, "SATKER"); expect(rows).toHaveLength(1); expect(rows.every((row) => row.organization === "Dinas Kesehatan")).toBe(true); });
  it("filter Satker selalu dikunci ke Organization Scope", () => { expect(effectiveReportFilter(filter, "SATKER").organization).toBe("Dinas Kesehatan"); expect(() => assertReportScope("SATKER", filter)).toThrow(/di luar scope/); });
  it("Pimpinan tetap dapat memakai scope lintas organisasi", () => { expect(scopeReportRows(reportRows, "PIMPINAN")).toHaveLength(reportRows.length); expect(() => assertReportScope("PIMPINAN", filter)).not.toThrow(); });
});
