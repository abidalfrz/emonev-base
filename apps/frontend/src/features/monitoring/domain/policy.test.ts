import { describe, expect, it } from "vitest";
import { monitoringFixtures } from "../data/mock-monitoring";
import { applyDraft, applySatkerTransition, assertSatkerMutation, canSubmit, getAllowedActions, getCompleteness, getCompletenessChecks, getEffectiveSeverity, getFinancialCalculation, isSatkerEditable } from "./policy";

const fixture = (code: string) => structuredClone(monitoringFixtures.find((item) => item.code === code)!);

describe("Satker monitoring policy", () => {
  it("mengizinkan submit hanya untuk Draft lengkap pada periode Open", () => {
    const complete = fixture("MON-2026-058");
    expect(canSubmit(complete)).toBe(true);
    expect(getAllowedActions(complete)).toEqual(["SUBMIT"]);
    expect(applySatkerTransition(complete, "SUBMIT").status).toBe("SUBMITTED");
  });

  it("menolak submit Draft yang belum lengkap", () => {
    expect(() => assertSatkerMutation(fixture("MON-2026-052"), "SUBMIT")).toThrow("Lengkapi seluruh persyaratan");
  });

  it("menolak seluruh mutation pada periode Closed", () => {
    const closed = fixture("MON-2026-021");
    expect(getAllowedActions(closed)).toEqual([]);
    expect(() => assertSatkerMutation(closed, "SAVE_DRAFT")).toThrow("Periode telah ditutup");
  });

  it("hanya menawarkan item Draft atau Revision Requested pada periode Open", () => {
    expect(isSatkerEditable(fixture("MON-2026-052"))).toBe(true);
    expect(isSatkerEditable(fixture("MON-2026-044"))).toBe(true);
    expect(isSatkerEditable(fixture("MON-2026-041"))).toBe(false);
    expect(isSatkerEditable(fixture("MON-2026-021"))).toBe(false);
  });

  it("mengembalikan error target ketika baseline tidak tersedia", () => {
    expect(() => assertSatkerMutation(fixture("MON-2026-061"), "SUBMIT")).toThrow("Target baseline tidak ditemukan");
  });

  it("menghitung kelengkapan hanya dari persyaratan wajib", () => {
    expect(getCompleteness(fixture("MON-2026-058"))).toBe(100);
    expect(getCompleteness(fixture("MON-2026-052"))).toBeLessThan(100);
  });

  it("mengikuti HPS, penawaran, dan bukti yang diwajibkan checklist", () => {
    const item = { ...fixture("MON-2026-058"), packages: [], evidences: [] };
    const requirements = { requireHps: true, requireOffers: true, requireEvidence: true };
    const checks = getCompletenessChecks(item, requirements);

    expect(checks.find((check) => check.key === "hps")).toMatchObject({ required: true, complete: false });
    expect(checks.find((check) => check.key === "offers")).toMatchObject({ required: true, complete: false });
    expect(checks.find((check) => check.key === "evidence")).toMatchObject({ required: true, complete: false });
    expect(getCompleteness(item, requirements)).toBeLessThan(100);
  });

  it("mengubah severity menjadi On Track ketika aktual sama dengan target", () => {
    const item = { ...fixture("MON-2026-052"), actual: 65 };
    expect(getEffectiveSeverity(item)).toBe("ON_TRACK");
    const checks = getCompletenessChecks(item);
    expect(checks.find((check) => check.key === "cause")?.required).toBe(false);
    expect(checks.find((check) => check.key === "followUp")?.required).toBe(false);
  });

  it("menerapkan threshold Warning dan Critical berdasarkan performance gap", () => {
    const item = fixture("MON-2026-052");
    expect(getEffectiveSeverity({ ...item, actual: 62 })).toBe("WARNING");
    expect(getEffectiveSeverity({ ...item, actual: 58 })).toBe("CRITICAL");
  });

  it("membalik performance gap untuk indikator lower is better", () => {
    const item = { ...fixture("MON-2026-052"), performanceDirection: "LOWER_IS_BETTER" as const, target: 10 };
    expect(getEffectiveSeverity({ ...item, actual: 8 })).toBe("ON_TRACK");
    expect(getEffectiveSeverity({ ...item, actual: 11 })).toBe("WARNING");
    expect(getEffectiveSeverity({ ...item, actual: 12 })).toBe("CRITICAL");
  });

  it("menghitung ulang severity saat draft disimpan", () => {
    const item = fixture("MON-2026-052");
    const updated = applyDraft(item, {
      version: item.version,
      values: [
        { dimension: "PERFORMANCE", valueType: "PERIODIC", actual: "60" },
        { dimension: "PERFORMANCE", valueType: "CUMULATIVE", actual: "65" },
        { dimension: "FINANCIAL", valueType: "CUMULATIVE", actual: String(item.budgetRealization) },
      ],
      notes: "Capaian indikator telah memenuhi target kumulatif periode berjalan.",
      cause: "",
      followUpPlan: "",
    });
    expect(updated.severity).toBe("ON_TRACK");
    expect(canSubmit(updated)).toBe(true);
  });

  it("menghitung target, realisasi, deviasi, dan severity keuangan secara terpisah", () => {
    const calculation = getFinancialCalculation({
      budget: 4_850_000_000,
      budgetRealization: 3_210_000_000,
      financialTarget: 70,
    });

    expect(calculation.actual).toBeCloseTo(66.19, 2);
    expect(calculation.deviation).toBeCloseTo(-3.81, 2);
    expect(calculation.performanceGap).toBeCloseTo(-5.45, 2);
    expect(calculation.severity).toBe("WARNING");
  });

  it("tidak membuat deviasi semu ketika target keuangan belum ditetapkan", () => {
    expect(getFinancialCalculation({
      budget: 1_000_000_000,
      budgetRealization: 500_000_000,
      financialTarget: null,
    })).toEqual({
      target: null,
      actual: 50,
      deviation: null,
      performanceGap: null,
      severity: null,
    });
  });
});
