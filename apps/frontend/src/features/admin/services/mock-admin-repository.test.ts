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

describe("repository pagu Pimpinan preview", () => {
  beforeEach(() => window.localStorage.clear());

  it("membuat pagu kegiatan dan Budget Version 1 secara atomik", async () => {
    const repository = new MockAdminRepository();
    const input = {
      organizationId: "org-pupr",
      fiscalYearId: "fy-2026",
      activityId: "activity-pupr",
      subactivityId: "subactivity-pupr",
      amount: 12_500_000_000,
      currency: "IDR" as const,
      fundingSourceId: "funding-1",
      effectiveAt: "2026-01-01",
      reason: "Pagu awal program jalan tahun anggaran 2026",
    };

    const state = await repository.createBudget(input);
    const created = state.budgets.find((budget) => budget.organizationId === "org-pupr");

    expect(created).toEqual(expect.objectContaining({
      fiscalYear: 2026,
      activity: "Penyelenggaraan Jalan Kabupaten",
      subactivity: "Pemeliharaan Jalan",
      fundingSource: "APBD",
      versions: [expect.objectContaining({ versionNumber: 1, amount: 12_500_000_000 })],
    }));
    expect(state.auditEvents[0]).toEqual(expect.objectContaining({
      action: "BUDGET_CREATED",
      actor: "Arif Pratama",
    }));
    await expect(repository.createBudget(input)).rejects.toThrow(/sudah tersedia/);
  });

  it("menolak subkegiatan yang tidak berada di bawah kegiatan", async () => {
    const repository = new MockAdminRepository();

    await expect(repository.createBudget({
      organizationId: "org-pupr",
      fiscalYearId: "fy-2026",
      activityId: "activity-pupr",
      subactivityId: "subactivity-health",
      amount: 1_000_000,
      currency: "IDR",
      fundingSourceId: null,
      effectiveAt: "2026-01-01",
      reason: "Pagu awal",
    })).rejects.toThrow(/Subkegiatan/);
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
