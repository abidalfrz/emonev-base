import { afterEach, describe, expect, it, vi } from "vitest";

import { HttpReviewRepository } from "./http-review-repository";

afterEach(() => vi.unstubAllGlobals());

describe("HttpReviewRepository", () => {
  it("menormalisasi Monitoring Item terkirim menjadi antrean review Pimpinan", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: [{
        item: {
          id: "monitor-health",
          submissionId: "submission-health",
          organizationId: "org-health",
          programCode: "1.02.01",
          activityCode: "1.02.01.2.01",
          subactivityCode: "1.02.01.2.01.01",
          indicatorCode: "IK-001",
          fiscalYearId: "fy-2026",
          periodId: "period-q2",
          status: "SUBMITTED",
          budgetVersion: { versionNumber: 1, amount: 3_000_000_000 },
          realization: { revisionNumber: 1, version: 2, performanceActual: "80", financialActual: 750_000_000, notes: "Selesai", cause: "", followUpPlan: "" },
          packages: [],
          evidences: [],
          operationalVersion: 2,
          allowedActions: [],
        },
        target: { value: "80" },
        remainingBudget: 2_250_000_000,
        organizationName: "Dinas Kesehatan",
        organizationCode: "OPD-001",
        submittedBy: "Operator Satker",
        submittedAt: "2026-09-23T01:00:00Z",
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));

    const [item] = await new HttpReviewRepository("/api/v1").list();

    expect(item).toMatchObject({
      id: "monitor-health",
      submissionId: "submission-health",
      organization: "Dinas Kesehatan",
      status: "SUBMITTED",
      target: 80,
      actual: 80,
      inPimpinanScope: true,
    });
  });

  it("memulai review dengan submissionId lalu memuat ulang detail Monitoring Item", async () => {
    const apiItem = {
      id: "monitor-health",
      submissionId: "submission-health",
      organizationId: "org-health",
      programCode: "1.02.01",
      activityCode: "1.02.01.2.01",
      subactivityCode: "1.02.01.2.01.01",
      indicatorCode: "IK-001",
      fiscalYearId: "fy-2026",
      periodId: "period-q2",
      status: "IN_REVIEW",
      budgetVersion: { versionNumber: 1, amount: 3_000_000_000 },
      realization: { revisionNumber: 1, version: 2, performanceActual: "80", financialActual: 750_000_000, notes: "Selesai", cause: "", followUpPlan: "" },
      operationalVersion: 2,
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: apiItem }), { status: 200, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { item: apiItem, target: { value: "80" }, remainingBudget: 2_250_000_000 } }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const item = await new HttpReviewRepository("/api/v1").transition("submission-health", "START_REVIEW", { expectedVersion: 2 });

    expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/v1/submissions/submission-health/start-review", expect.objectContaining({ method: "POST" }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/v1/monitoring-items/monitor-health", expect.any(Object));
    expect(item.status).toBe("IN_REVIEW");
  });
});
