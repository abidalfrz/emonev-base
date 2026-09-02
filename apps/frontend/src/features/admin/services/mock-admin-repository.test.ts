import { beforeEach, describe, expect, it } from "vitest";

import { MockAdminRepository } from "./mock-admin-repository";

describe("repository target keuangan preview", () => {
  beforeEach(() => window.localStorage.clear());

  it("membuat target financial versi pertama dan audit event", async () => {
    const repository = new MockAdminRepository();
    const input = {
      organizationId: "org-health",
      activityId: "activity-health",
      indicatorId: "indicator-finance-health",
      fiscalYearId: "fy-2026",
      horizon: "PERIOD" as const,
      periodId: "period-q3",
      dimension: "FINANCIAL" as const,
      valueType: "CUMULATIVE" as const,
      value: 45,
    };

    const state = await repository.createTarget(input);
    const created = state.targets.find((target) => target.periodId === "period-q3" && target.dimension === "FINANCIAL");

    expect(created).toEqual(expect.objectContaining({
      organization: "Dinas Kesehatan",
      activity: "Peningkatan Layanan Kesehatan Dasar",
      indicator: "Persentase penyerapan anggaran",
      value: 45,
      version: 1,
    }));
    expect(state.auditEvents[0]).toEqual(expect.objectContaining({
      action: "TARGET_CREATED",
      actor: "Arif Pratama",
    }));
    await expect(repository.createTarget(input)).rejects.toThrow(/sudah tersedia/);
  });
});

describe("repository akses pengguna preview", () => {
  beforeEach(() => window.localStorage.clear());

  it("mengabaikan scope manual dan memasang institution untuk Admin atau Pimpinan", async () => {
    const repository = new MockAdminRepository();
    const state = await repository.updateUser("usr-satker-1", {
      role: "PIMPINAN",
      scopeIds: ["org-social"],
    });

    expect(state.users.find((user) => user.id === "usr-satker-1")).toEqual(expect.objectContaining({
      role: "PIMPINAN",
      scopeIds: ["org-root"],
      scopeMode: "SELF_AND_DESCENDANTS",
    }));
  });

  it("mewajibkan satu OPD aktif untuk Satker", async () => {
    const repository = new MockAdminRepository();

    await expect(repository.updateUser("usr-pimpinan", {
      role: "SATKER",
      scopeIds: ["org-root"],
    })).rejects.toThrow(/OPD aktif/);

    const state = await repository.updateUser("usr-pimpinan", {
      role: "SATKER",
      scopeIds: ["org-pupr"],
    });
    expect(state.users.find((user) => user.id === "usr-pimpinan")).toEqual(expect.objectContaining({
      scopeIds: ["org-pupr"],
      scopeMode: "SELF",
    }));
  });
});
