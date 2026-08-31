import { describe, expect, it } from "vitest";
import { adminFixture } from "../data/mock-admin";
import { assertOrganizationParent, canConfirmImport, reviseBudget, transitionPeriod, updateThreshold, validateInstitution } from "./policy";

describe("aturan administrasi Phase 5", () => {
  it("menolak profil instansi yang tidak valid", () => { expect(validateInstitution({ ...adminFixture.institution, email: "bukan-email", website: "nusantara.go.id" })).toEqual(expect.objectContaining({ email: expect.any(String), website: expect.any(String) })); });
  it("menolak cycle pada hierarchy organisasi", () => { expect(() => assertOrganizationParent(adminFixture.organizations, "org-health", "org-health-unit")).toThrow(/cycle/i); });
  it("re-open periode tertutup wajib memiliki alasan", () => { expect(() => transitionPeriod(adminFixture.periods[0], "REOPEN")).toThrow(/Alasan wajib/); expect(transitionPeriod(adminFixture.periods[0], "REOPEN", "Koreksi data sumber").state).toBe("OPEN"); });
  it("revisi pagu menambah versi tanpa mengubah versi lama", () => { const source = adminFixture.budgets[0]; const revised = reviseBudget(source, 2, 5_000_000_000, "Penyesuaian DPA yang telah ditetapkan"); expect(revised.versions).toHaveLength(3); expect(revised.versions[0]).toEqual(source.versions[0]); expect(revised.versions.at(-1)?.versionNumber).toBe(3); });
  it("menolak konflik expected version pagu", () => { expect(() => reviseBudget(adminFixture.budgets[0], 1, 1, "Revisi")).toThrow(/Versi pagu telah berubah/); });
  it("critical threshold harus lebih besar dari warning", () => { expect(() => updateThreshold(adminFixture.thresholds[0], 10, 5)).toThrow(/Critical gap/); });
  it("konfirmasi impor membutuhkan preview valid", () => { expect(canConfirmImport({ id: "1", resourceType: "PROGRAMS", fileName: "a.csv", status: "READY_FOR_PREVIEW", totalRows: 1, validRows: 0, errorRows: 1, duplicateRows: 0, previewVersion: "v1", rows: [], createdAt: "2026-01-01" })).toBe(false); });
});
