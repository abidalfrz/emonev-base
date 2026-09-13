import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { dashboardFixtures } from "@/features/dashboard/data/mock-dashboard";
import { DashboardTrendChart } from "./dashboard-trend-chart";

describe("DashboardTrendChart", () => {
  it("memisahkan dimensi dan memfilter tren berdasarkan program", () => {
    render(<DashboardTrendChart series={dashboardFixtures.SATKER.trendSeries} />);

    expect(screen.getByRole("heading", { name: "Tren target dan realisasi kinerja" })).toBeInTheDocument();
    expect(screen.getByText(/Realisasi kinerja kumulatif mencapai 72%/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Keuangan" }));
    expect(screen.getByRole("heading", { name: "Tren target dan realisasi keuangan" })).toBeInTheDocument();
    expect(screen.getByText(/Realisasi keuangan kumulatif mencapai 66%/)).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Program" }), {
      target: { value: "program-disease-prevention" },
    });
    expect(screen.getByText(/Realisasi keuangan Program Pencegahan dan Pengendalian Penyakit mencapai 61%/)).toBeInTheDocument();
  });

  it("menyediakan legenda, nilai akhir, dan tabel alternatif", () => {
    render(<DashboardTrendChart series={dashboardFixtures.SATKER.trendSeries} />);

    expect(screen.getByLabelText("Legenda grafik")).toHaveTextContent("Target Kinerja");
    expect(screen.getByLabelText("Legenda grafik")).toHaveTextContent("Realisasi Kinerja");
    expect(screen.getByText("Target Jun")).toBeInTheDocument();
    expect(screen.getByText("Realisasi Jun")).toBeInTheDocument();
    expect(screen.getAllByText("−4 pp").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText("Lihat data grafik"));
    expect(screen.getByRole("columnheader", { name: "Bulan" })).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(7);
  });
});
