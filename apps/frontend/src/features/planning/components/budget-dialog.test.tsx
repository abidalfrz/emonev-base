import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { adminFixture } from "@/features/admin/data/mock-admin";

import { BudgetDialog } from "./budget-dialog";

describe("BudgetDialog", () => {
  it("mengikuti hierarki OPD, Program, Kegiatan dan membuat Budget Version 1", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <BudgetDialog
        organizations={adminFixture.organizations}
        fiscalYears={adminFixture.fiscalYears}
        masterRecords={adminFixture.masterRecords}
        budgets={adminFixture.budgets}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText("Program")).toBeDisabled();
    expect(screen.getByLabelText("Kegiatan")).toBeDisabled();

    await user.selectOptions(screen.getByLabelText("OPD"), "org-pupr");
    await user.selectOptions(screen.getByLabelText("Program"), "program-pupr");
    await user.selectOptions(screen.getByLabelText("Kegiatan"), "activity-pupr");
    await user.selectOptions(screen.getByLabelText(/Subkegiatan/), "subactivity-pupr");
    await user.selectOptions(screen.getByLabelText(/Sumber dana/), "funding-1");
    await user.type(screen.getByLabelText("Pagu awal (Rp)"), "12500000000");
    await user.type(screen.getByLabelText("Alasan penetapan"), "Pagu awal program jalan tahun anggaran 2026");
    await user.click(screen.getByRole("button", { name: "Simpan pagu awal" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      organizationId: "org-pupr",
      fiscalYearId: "fy-2026",
      activityId: "activity-pupr",
      subactivityId: "subactivity-pupr",
      amount: 12_500_000_000,
      currency: "IDR",
      fundingSourceId: "funding-1",
      effectiveAt: "2026-01-01",
    }));
  });

  it("mencegah pagu dengan identitas yang sudah tersedia", async () => {
    const user = userEvent.setup();
    render(
      <BudgetDialog
        organizations={adminFixture.organizations}
        fiscalYears={adminFixture.fiscalYears}
        masterRecords={adminFixture.masterRecords}
        budgets={adminFixture.budgets}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    await user.selectOptions(screen.getByLabelText("OPD"), "org-health");
    await user.selectOptions(screen.getByLabelText("Program"), "program-health");
    await user.selectOptions(screen.getByLabelText("Kegiatan"), "activity-health");
    await user.selectOptions(screen.getByLabelText("Subkegiatan"), "subactivity-health");

    expect(screen.getByText("Pagu dengan identitas ini sudah tersedia.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Simpan pagu awal" })).toBeDisabled();
  });
});
