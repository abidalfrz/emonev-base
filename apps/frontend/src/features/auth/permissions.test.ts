import { describe, expect, it } from "vitest";
import { canOpenAdminWorkspace, canOpenPimpinanWorkspace, canOpenReports, canOpenSatkerMonitoring, hasPermission } from "./permissions";

describe("RBAC frontend preview", () => {
  it("hanya Satker dapat membuka ruang kerja Satker", () => {
    expect(canOpenSatkerMonitoring("SATKER")).toBe(true);
    expect(canOpenSatkerMonitoring("PIMPINAN")).toBe(false);
    expect(canOpenSatkerMonitoring("ADMIN")).toBe(false);
  });

  it("Satker tidak mendapat capability review atau verify", () => {
    expect(hasPermission("SATKER", "submission.start_review")).toBe(false);
    expect(hasPermission("SATKER", "submission.verify")).toBe(false);
  });

  it("hanya Pimpinan dapat membuka ruang kerja review", () => {
    expect(canOpenPimpinanWorkspace("PIMPINAN")).toBe(true);
    expect(canOpenPimpinanWorkspace("SATKER")).toBe(false);
    expect(canOpenPimpinanWorkspace("ADMIN")).toBe(false);
  });

  it("Pimpinan memiliki capability workflow tanpa hak edit Actual", () => {
    expect(hasPermission("PIMPINAN", "submission.start_review")).toBe(true);
    expect(hasPermission("PIMPINAN", "submission.request_revision")).toBe(true);
    expect(hasPermission("PIMPINAN", "submission.verify")).toBe(true);
    expect(hasPermission("PIMPINAN", "submission.reopen")).toBe(true);
    expect(hasPermission("PIMPINAN", "realization.save_draft")).toBe(false);
    expect(hasPermission("PIMPINAN", "planning.manage")).toBe(true);
    expect(hasPermission("PIMPINAN", "budget.manage")).toBe(true);
    expect(hasPermission("PIMPINAN", "threshold.manage")).toBe(true);
  });

  it("Admin dapat mengelola konfigurasi tanpa kewenangan workflow", () => {
    expect(canOpenAdminWorkspace("ADMIN")).toBe(true);
    expect(hasPermission("ADMIN", "master_data.manage")).toBe(true);
    expect(hasPermission("ADMIN", "submission.verify")).toBe(false);
    expect(hasPermission("ADMIN", "realization.save_draft")).toBe(false);
    expect(hasPermission("ADMIN", "planning.manage")).toBe(false);
    expect(hasPermission("ADMIN", "budget.manage")).toBe(false);
    expect(hasPermission("ADMIN", "threshold.manage")).toBe(false);
  });

  it("semua role dapat membuka laporan sesuai capability masing-masing", () => {
    expect(["SATKER", "PIMPINAN", "ADMIN"].every((role) => canOpenReports(role as "SATKER" | "PIMPINAN" | "ADMIN"))).toBe(true);
    expect(hasPermission("SATKER", "report.official.generate")).toBe(false);
  });
});
