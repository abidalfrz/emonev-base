import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { reportRows } from "../data/mock-reporting";
import { ReportFormatPreview } from "./report-format-preview";

const baseProps = {
  rows: reportRows,
  organization: "ALL",
  period: "Triwulan II 2026",
  official: false,
} as const;

describe("ReportFormatPreview", () => {
  it("menampilkan simulasi dua halaman PDF dengan filter aktif", () => {
    render(<ReportFormatPreview {...baseProps} format="PDF" />);

    expect(screen.getByLabelText("Preview dokumen PDF")).toBeInTheDocument();
    expect(screen.getByText("Laporan Konsolidasi E-Monev")).toBeInTheDocument();
    expect(screen.getByText("Halaman 1 dari 2")).toBeInTheDocument();
    expect(screen.getByText("Halaman 2 dari 2")).toBeInTheDocument();
  });

  it("memungkinkan pengguna berpindah sheet Excel", async () => {
    const user = userEvent.setup();
    render(<ReportFormatPreview {...baseProps} format="EXCEL" />);

    expect(screen.getByRole("tab", { name: "Ringkasan" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("tab", { name: "Deviasi" }));

    expect(screen.getByRole("tab", { name: "Deviasi" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Actual - Target")).toBeInTheDocument();
  });
});
