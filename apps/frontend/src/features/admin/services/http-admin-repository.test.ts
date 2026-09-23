import { afterEach, describe, expect, it, vi } from "vitest";

import { HttpAdminRepository } from "./http-admin-repository";

describe("HttpAdminRepository untuk halaman perencanaan", () => {
  afterEach(() => vi.restoreAllMocks());

  it("memuat data perencanaan Pimpinan tanpa meminta endpoint riwayat Admin", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      data: {
        organizations: [],
        masterRecords: [],
        targets: [{
          id: "target-import",
          organizationId: "org-health",
          indicatorId: "ind-01",
          indicatorCode: "IK-001",
          fiscalYearId: "fy-2026",
          targetHorizon: "PERIOD",
          periodId: "period-q2",
          dimension: "PERFORMANCE",
          valueType: "PERIODIC",
          value: "80",
          version: 1,
        }],
        budgets: [],
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const state = await new HttpAdminRepository("/api/v1", false).getState();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/admin/master-data", { credentials: "include" });
    expect(state.targets).toEqual(expect.arrayContaining([
      expect.objectContaining({ indicator: "IK-001", period: "Q2", value: 80 }),
    ]));
  });
});
