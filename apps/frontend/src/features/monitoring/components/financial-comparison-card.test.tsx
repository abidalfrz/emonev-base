import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { ReviewProvider } from "@/features/review/components/review-provider";
import { ReviewDetailView } from "@/features/review/components/review-detail-view";
import { FinancialComparisonCard } from "./financial-comparison-card";
import { MonitoringDetailView } from "./monitoring-detail-view";
import { MonitoringProvider } from "./monitoring-provider";

describe("FinancialComparisonCard", () => {
  beforeEach(() => window.localStorage.clear());

  it("menampilkan target, actual, deviasi, nominal ekuivalen, dan severity", () => {
    render(
      <FinancialComparisonCard
        budget={4_850_000_000}
        budgetVersion={2}
        budgetRealization={3_210_000_000}
        financialTarget={70}
        headingId="financial-test"
      />,
    );

    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText("66,2%")).toBeInTheDocument();
    expect(screen.getByText("−3,8 pp")).toBeInTheDocument();
    expect(screen.getByText("Warning")).toBeInTheDocument();
    expect(screen.queryByText(/Threshold Keuangan default/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Setara Rp.3\.395\.000\.000/)).toBeInTheDocument();

    const section = screen.getByRole("region", { name: "Anggaran dan capaian keuangan" });
    const amountGrid = section.querySelector("dl");
    expect(section).toHaveClass("min-w-0");
    expect(amountGrid).toHaveClass("grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]");
    expect(screen.getByText(/Rp.4\.850\.000\.000/)).toHaveClass("break-words");
  });

  it("menampilkan status eksplisit ketika target keuangan belum tersedia", () => {
    render(
      <FinancialComparisonCard
        budget={1_000_000_000}
        budgetVersion={1}
        budgetRealization={500_000_000}
        financialTarget={null}
        headingId="financial-missing"
      />,
    );

    expect(screen.getByText("Target keuangan belum ditetapkan")).toBeInTheDocument();
    expect(screen.getByText("Belum dapat dinilai")).toBeInTheDocument();
    expect(screen.queryByText("0 pp")).not.toBeInTheDocument();
  });

  it("dipakai pada detail Satker", async () => {
    render(
      <MonitoringProvider>
        <MonitoringDetailView id="MON-2026-041" />
      </MonitoringProvider>,
    );

    const heading = await screen.findByRole("heading", { name: "Anggaran dan capaian keuangan" });
    const section = heading.closest("section");
    expect(section).not.toBeNull();
    expect(within(section!).getByText("Target keuangan kumulatif")).toBeInTheDocument();
    expect(within(section!).getByText("Warning")).toBeInTheDocument();
  });

  it("dipakai pada detail review Pimpinan", async () => {
    render(
      <ReviewProvider>
        <ReviewDetailView id="MON-2026-071" />
      </ReviewProvider>,
    );

    const heading = await screen.findByRole("heading", { name: "Perbandingan target dan realisasi keuangan" });
    const section = heading.closest("section");
    expect(section).not.toBeNull();
    expect(within(section!).getByText("63,5%")).toBeInTheDocument();
    expect(within(section!).getByText("−6,5 pp")).toBeInTheDocument();
  });
});
