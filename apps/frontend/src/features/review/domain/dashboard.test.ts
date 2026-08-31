import { describe, expect, it } from "vitest";

import { reviewFixtures } from "../data/mock-review";
import { buildPimpinanDashboard } from "./dashboard";

describe("Pimpinan dashboard read model", () => {
  it("mengagregasi hanya item dalam Organization Scope", () => {
    const summary = buildPimpinanDashboard(reviewFixtures);
    expect(summary.organizations).toHaveLength(4);
    expect(summary.organizations.some((entry) => entry.name.includes("Luar Scope"))).toBe(false);
  });

  it("menghitung pending review hanya dari Submitted dan Resubmitted", () => {
    const scoped = reviewFixtures.filter((item) => item.organization !== "Unit Wilayah di Luar Scope");
    const expected = scoped.filter((item) => item.status === "SUBMITTED" || item.status === "RESUBMITTED").length;
    expect(buildPimpinanDashboard(reviewFixtures).pendingReview).toBe(expected);
  });

  it("menghitung official count hanya dari status Verified aktif", () => {
    const summary = buildPimpinanDashboard(reviewFixtures);
    expect(summary.officialCount).toBe(reviewFixtures.filter((item) => item.organization !== "Unit Wilayah di Luar Scope" && item.status === "VERIFIED").length);
  });

  it("menghasilkan persentase keuangan dari penjumlahan anggaran", () => {
    const summary = buildPimpinanDashboard(reviewFixtures);
    expect(summary.totalBudget).toBeGreaterThan(0);
    expect(summary.financialProgress).toBeGreaterThan(0);
  });
});
