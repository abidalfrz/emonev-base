import { describe, expect, it } from "vitest";
import { monitoringFixtures } from "../data/mock-monitoring";
import { applyDraft, applySatkerTransition, assertSatkerMutation, canSubmit, getAllowedActions, getCompleteness, getCompletenessChecks, getEffectiveSeverity } from "./policy";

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

  it("mengembalikan error target ketika baseline tidak tersedia", () => {
    expect(() => assertSatkerMutation(fixture("MON-2026-061"), "SUBMIT")).toThrow("Target baseline tidak ditemukan");
  });

  it("menghitung kelengkapan hanya dari persyaratan wajib", () => {
    expect(getCompleteness(fixture("MON-2026-058"))).toBe(100);
    expect(getCompleteness(fixture("MON-2026-052"))).toBeLessThan(100);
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
});
