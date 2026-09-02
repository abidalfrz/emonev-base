import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { adminFixture } from "@/features/admin/data/mock-admin";

import { TargetDialog } from "./target-dialog";

function renderDialog(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(
    <TargetDialog
      organizations={adminFixture.organizations}
      fiscalYears={adminFixture.fiscalYears}
      periods={adminFixture.periods}
      masterRecords={adminFixture.masterRecords}
      budgets={adminFixture.budgets}
      onClose={vi.fn()}
      onSubmit={onSubmit}
    />,
  );
  return onSubmit;
}

describe("form Target Pimpinan", () => {
  it("membuat Target Kinerja periodik", async () => {
    const user = userEvent.setup();
    const onSubmit = renderDialog();

    await user.selectOptions(screen.getByLabelText("OPD"), "org-health");
    await user.selectOptions(screen.getByLabelText("Kegiatan"), "activity-health");
    await user.selectOptions(screen.getByLabelText("Dimensi"), "PERFORMANCE");
    await user.selectOptions(screen.getByLabelText("Indikator kinerja"), "indicator-health");
    await user.selectOptions(screen.getByLabelText("Periode"), "period-q3");
    await user.type(screen.getByLabelText("Nilai target"), "85");
    await user.click(screen.getByRole("button", { name: "Simpan target" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      dimension: "PERFORMANCE",
      horizon: "PERIOD",
      periodId: "period-q3",
      valueType: "CUMULATIVE",
      value: 85,
    }));
    expect(screen.getByText(/satuan indikator: %/i)).toBeInTheDocument();
  });

  it("menghapus periode dan sifat nilai untuk Target Tahunan", async () => {
    const user = userEvent.setup();
    const onSubmit = renderDialog();

    await user.selectOptions(screen.getByLabelText("OPD"), "org-edu");
    await user.selectOptions(screen.getByLabelText("Kegiatan"), "activity-edu");
    await user.selectOptions(screen.getByLabelText("Dimensi"), "PHYSICAL");
    await user.selectOptions(screen.getByLabelText("Indikator fisik"), "indicator-physical-edu");
    await user.selectOptions(screen.getByLabelText("Cakupan target"), "ANNUAL");
    await user.type(screen.getByLabelText("Nilai target"), "100");
    await user.click(screen.getByRole("button", { name: "Simpan target" }));

    expect(screen.queryByLabelText("Periode")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Sifat nilai")).not.toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      dimension: "PHYSICAL",
      horizon: "ANNUAL",
      periodId: null,
      valueType: null,
    }));
  });

  it("membuat Target Keuangan dan menampilkan estimasi pagu", async () => {
    const user = userEvent.setup();
    const onSubmit = renderDialog();

    await user.selectOptions(screen.getByLabelText("OPD"), "org-health");
    await user.selectOptions(screen.getByLabelText("Kegiatan"), "activity-health");
    await user.selectOptions(screen.getByLabelText("Dimensi"), "FINANCIAL");
    await user.selectOptions(screen.getByLabelText("Indikator keuangan"), "indicator-finance-health");
    await user.selectOptions(screen.getByLabelText("Periode"), "period-q2");
    await user.type(screen.getByLabelText("Nilai target"), "45");
    await user.click(screen.getByRole("button", { name: "Simpan target" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      dimension: "FINANCIAL",
      value: 45,
    }));
    expect(screen.getByText(/Target 45% setara sekitar/)).toBeInTheDocument();
  });

  it("mereset kegiatan dan indikator ketika OPD berubah", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.selectOptions(screen.getByLabelText("OPD"), "org-health");
    await user.selectOptions(screen.getByLabelText("Kegiatan"), "activity-health");
    await user.selectOptions(screen.getByLabelText("Indikator kinerja"), "indicator-health");
    await user.selectOptions(screen.getByLabelText("OPD"), "org-edu");

    expect(screen.getByLabelText("Kegiatan")).toHaveValue("");
    expect(screen.getByLabelText("Indikator kinerja")).toHaveValue("");
  });
});
