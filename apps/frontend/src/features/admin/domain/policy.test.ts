import { describe, expect, it } from "vitest";
import { adminFixture } from "../data/mock-admin";
import { assertOrganizationParent, canConfirmImport, reviseBudget, transitionPeriod, updateTarget, updateThreshold, validateInstitution, validateMasterRecord, validateTargetCreate } from "./policy";

describe("aturan administrasi Phase 5", () => {
  it("menolak profil instansi yang tidak valid", () => { expect(validateInstitution({ ...adminFixture.institution, email: "bukan-email", website: "nusantara.go.id" })).toEqual(expect.objectContaining({ email: expect.any(String), website: expect.any(String) })); });
  it("menolak cycle pada hierarchy organisasi", () => { expect(() => assertOrganizationParent(adminFixture.organizations, "org-health", "org-health-unit")).toThrow(/cycle/i); });
  it("re-open periode tertutup wajib memiliki alasan", () => { expect(() => transitionPeriod(adminFixture.periods[0], "REOPEN")).toThrow(/Alasan wajib/); expect(transitionPeriod(adminFixture.periods[0], "REOPEN", "Koreksi data sumber").state).toBe("OPEN"); });
  it("revisi pagu menambah versi tanpa mengubah versi lama", () => { const source = adminFixture.budgets[0]; const revised = reviseBudget(source, 2, 5_000_000_000, "Penyesuaian DPA yang telah ditetapkan"); expect(revised.versions).toHaveLength(3); expect(revised.versions[0]).toEqual(source.versions[0]); expect(revised.versions.at(-1)?.versionNumber).toBe(3); });
  it("menolak konflik expected version pagu", () => { expect(() => reviseBudget(adminFixture.budgets[0], 1, 1, "Revisi")).toThrow(/Versi pagu telah berubah/); });
  it("perubahan target oleh Pimpinan menaikkan versi dan memerlukan alasan", () => {
    const source = adminFixture.targets[0];
    const updated = updateTarget(source, source.version, 92, "Penyesuaian hasil rapat evaluasi");
    expect(updated.value).toBe(92);
    expect(updated.version).toBe(source.version + 1);
    expect(() => updateTarget(source, source.version, 92, "Singkat")).toThrow(/minimal 10 karakter/);
  });
  it("critical threshold harus lebih besar dari warning", () => { const source = adminFixture.thresholds[0]; expect(() => updateThreshold(source, source.version, 10, 5, "2026-09-01", "Evaluasi kebijakan severity")).toThrow(/Critical gap/); });
  it("perubahan threshold menaikkan versi dan memerlukan alasan", () => { const source = adminFixture.thresholds[0]; const updated = updateThreshold(source, source.version, 6, 16, "2026-09-01", "Evaluasi kebijakan severity"); expect(updated.version).toBe(source.version + 1); expect(updated.effectiveFrom).toBe("2026-09-01"); expect(() => updateThreshold(source, source.version, 6, 16, "2026-09-01", "Singkat")).toThrow(/minimal 10 karakter/); });
  it("konfirmasi impor membutuhkan preview valid", () => { expect(canConfirmImport({ id: "1", resourceType: "PROGRAMS", fileName: "a.csv", status: "READY_FOR_PREVIEW", totalRows: 1, validRows: 0, errorRows: 1, duplicateRows: 0, previewVersion: "v1", rows: [], createdAt: "2026-01-01" })).toBe(false); });
  it("master data hierarkis memerlukan OPD", () => {
    expect(() => validateMasterRecord({ kind: "PROGRAM", code: "PRG-01", name: "Program Baru" })).toThrow(/Pilih OPD/);
  });
  it("master data anak memerlukan data induk", () => {
    expect(() => validateMasterRecord({ kind: "ACTIVITY", organizationId: "org-health", code: "KEG-01", name: "Kegiatan Baru" })).toThrow(/data induk/);
  });
  it("referensi global tidak memerlukan OPD", () => {
    expect(() => validateMasterRecord({ kind: "UNIT", code: "ORG", name: "Orang" })).not.toThrow();
  });
  it("target keuangan periodik memerlukan periode dan dibatasi sampai 100 persen", () => {
    const input = {
      organizationId: "org-health",
      activityId: "activity-health",
      indicatorId: "indicator-finance-health",
      fiscalYearId: "fy-2026",
      horizon: "PERIOD" as const,
      periodId: "period-q2",
      dimension: "FINANCIAL" as const,
      valueType: "CUMULATIVE" as const,
      value: 45,
    };
    expect(() => validateTargetCreate(input)).not.toThrow();
    expect(() => validateTargetCreate({ ...input, periodId: null })).toThrow(/Periode/);
    expect(() => validateTargetCreate({ ...input, value: 101 })).toThrow(/100%/);
  });
});
