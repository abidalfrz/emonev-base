import { afterEach, describe, expect, it, vi } from "vitest";

import { HttpMonitoringRepository } from "./http-monitoring-repository";

const apiItem = {
  id: "monitor-import",
  submissionId: "submission-import",
  organizationId: "org-health",
  programCode: "1.02.01",
  activityCode: "1.02.01.2.01",
  subactivityCode: "1.02.01.2.01.01",
  indicatorCode: "IK-001",
  fiscalYearId: "fy-2026",
  periodId: "period-q2",
  status: "DRAFT",
  budgetVersion: { versionNumber: 2, amount: 3_100_000_000 },
  realization: { version: 1, performanceActual: "0", financialActual: 0, notes: "", cause: "", followUpPlan: "" },
  packages: [],
  allowedActions: ["SUBMIT"],
};

const detailEnvelope = {
  item: apiItem,
  target: { value: "80" },
  remainingBudget: 3_100_000_000,
};

describe("HttpMonitoringRepository", () => {
  afterEach(() => vi.restoreAllMocks());

  it("menghubungkan target hasil impor ke Monitoring Item", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      data: [{
        ...detailEnvelope,
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const items = await new HttpMonitoringRepository("/api/v1").list();

    expect(items[0]).toEqual(expect.objectContaining({
      organizationId: "org-health",
      periodId: "period-q2",
      indicator: "IK-001",
      target: 80,
      targetAvailable: true,
      budgetVersion: 2,
    }));
  });

  it("mengambil ulang detail lengkap setelah menyimpan draft agar Target tidak hilang", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: apiItem }), { status: 200, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: detailEnvelope }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const item = await new HttpMonitoringRepository("/api/v1").saveDraft("monitor-import", {
      version: 1,
      values: [
        { dimension: "PERFORMANCE", valueType: "CUMULATIVE", actual: "75" },
        { dimension: "FINANCIAL", valueType: "CUMULATIVE", actual: "500000000" },
      ],
      notes: "Progres berjalan",
      cause: "",
      followUpPlan: "",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/v1/monitoring-items/monitor-import");
    expect(item).toEqual(expect.objectContaining({ target: 80, targetAvailable: true }));
  });

  it("menormalkan packages dan offers null dari API menjadi array kosong", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      data: {
        ...detailEnvelope,
        item: {
          ...apiItem,
          packages: [{ id: "package-1", monitoringItemId: "monitor-import", code: "PKG-1", name: "Paket tanpa penawaran", hps: 1_000_000, offers: null, version: 1 }],
        },
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const item = await new HttpMonitoringRepository("/api/v1").get("monitor-import");

    expect(item.packages).toHaveLength(1);
    expect(item.packages?.[0]?.offers).toEqual([]);
  });
});
