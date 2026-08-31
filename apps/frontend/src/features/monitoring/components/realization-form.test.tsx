import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { monitoringFixtures } from "../data/mock-monitoring";
import { RealizationForm } from "./realization-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./monitoring-provider", () => ({
  useMonitoring: () => ({
    saveDraft: vi.fn(),
    transition: vi.fn(),
    addEvidence: vi.fn(),
    removeEvidence: vi.fn(),
  }),
}));

describe("RealizationForm", () => {
  it("mengubah field evaluasi menjadi opsional ketika aktual mencapai target", () => {
    const item = structuredClone(monitoringFixtures.find((entry) => entry.code === "MON-2026-052")!);
    render(<RealizationForm item={item} />);

    expect(screen.getByRole("textbox", { name: /Penyebab deviasi/ })).toBeRequired();
    expect(screen.getByRole("textbox", { name: /Tindak lanjut/ })).toBeRequired();

    fireEvent.change(screen.getByRole("spinbutton", { name: /Realisasi kumulatif/ }), { target: { value: "65" } });

    expect(screen.getByText(/Severity saat ini:/)).toHaveTextContent("On Track");
    expect(screen.getByRole("textbox", { name: /Penyebab deviasi/ })).not.toBeRequired();
    expect(screen.getByRole("textbox", { name: /Tindak lanjut/ })).not.toBeRequired();
  });
});
