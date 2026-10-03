import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MonitoringChecklist } from "@/features/checklists/domain/types";
import { monitoringFixtures } from "../data/mock-monitoring";
import { RealizationForm } from "./realization-form";

const mocks = vi.hoisted(() => ({
  saveDraft: vi.fn(),
  transition: vi.fn(),
  addEvidence: vi.fn(),
  removeEvidence: vi.fn(),
  addPackage: vi.fn(),
  addOffer: vi.fn(),
  listForSatker: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./monitoring-provider", () => ({
  useMonitoring: () => mocks,
}));
vi.mock("@/features/checklists/services/checklist-api", () => ({ checklistApi: { listForSatker: mocks.listForSatker } }));

function assignedChecklist(monitoringItemId: string, readiness: "BLOCKED" | "READY_TO_CONFIRM" | "CONFIRMED", unmetRequirements: string[] = []): MonitoringChecklist {
  return {
    id: "checklist-1", code: "CHK-001", title: "Checklist Triwulan II", organizationId: "org-health",
    fiscalYearId: "fy-2026", periodId: "period-q2", dueAt: "2026-06-30T00:00:00Z", status: "PUBLISHED",
    version: 1, completedItems: readiness === "CONFIRMED" ? 1 : 0, totalItems: 1,
    progressStatus: readiness === "CONFIRMED" ? "COMPLETE" : "IN_PROGRESS", isOverdue: false,
    items: [{
      id: "checklist-item-1", monitoringItemId, activityCode: "ACT-001", subactivityCode: "SUB-001", indicatorCode: "IK-001",
      required: true, requirePerformance: true, requireFinancial: true, requireHps: false, requireOffers: false, requireEvidence: true,
      readiness, unmetRequirements,
      confirmation: readiness === "CONFIRMED" ? { confirmed: true, confirmedBy: "user-satker", confirmedAt: "2026-06-20T00:00:00Z", version: 1, operationalVersion: 1 } : null,
    }],
  };
}

describe("RealizationForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listForSatker.mockResolvedValue([]);
  });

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

  it("membatasi HPS dengan Pagu aktif dan menyediakan label field yang jelas", () => {
    const item = structuredClone(monitoringFixtures.find((entry) => entry.code === "MON-2026-052")!);
    render(<RealizationForm item={item} />);

    const hps = screen.getByRole("spinbutton", { name: /Nilai HPS/ });
    expect(hps).toHaveAttribute("min", "1");
    expect(hps).toHaveAttribute("max", String(item.budget));
    expect(screen.getByRole("textbox", { name: /Kode paket/ })).toBeRequired();
    expect(screen.getByRole("textbox", { name: /Nama pekerjaan/ })).toBeRequired();
    expect(screen.getByText(/Realisasi tidak mengurangi batas HPS/)).toBeInTheDocument();
  });

  it("tetap merender paket lama ketika offers dari API bernilai null", () => {
    const item = structuredClone(monitoringFixtures.find((entry) => entry.code === "MON-2026-052")!);
    item.packages = [{ id: "package-null-offers", monitoringItemId: item.id, code: "PKG-NULL", name: "Paket tanpa penawaran", hps: 1_000_000, offers: null as never, version: 1 }];

    render(<RealizationForm item={item} />);

    expect(screen.getByText("Paket tanpa penawaran")).toBeInTheDocument();
    expect(screen.getByText("Belum ada penawaran untuk paket ini.")).toBeInTheDocument();
  });

  it("langsung submit tanpa menyimpan ulang draft yang sudah dikonfirmasi", async () => {
    const item = structuredClone(monitoringFixtures.find((entry) => entry.code === "MON-2026-058")!);
    mocks.listForSatker.mockResolvedValue([assignedChecklist(item.id, "CONFIRMED")]);
    mocks.transition.mockResolvedValue(item);
    render(<RealizationForm item={item} />);

    await screen.findByText(/status sudah dikonfirmasi/);
    fireEvent.click(screen.getByRole("button", { name: "Submit laporan" }));

    await waitFor(() => expect(mocks.transition).toHaveBeenCalledWith(item.submissionId, "SUBMIT"));
    expect(mocks.saveDraft).not.toHaveBeenCalled();
  });

  it("menyimpan perubahan dan meminta konfirmasi ulang tanpa langsung submit", async () => {
    const item = structuredClone(monitoringFixtures.find((entry) => entry.code === "MON-2026-058")!);
    mocks.listForSatker.mockResolvedValue([assignedChecklist(item.id, "CONFIRMED")]);
    mocks.saveDraft.mockResolvedValue(item);
    render(<RealizationForm item={item} />);

    await screen.findByText(/status sudah dikonfirmasi/);
    fireEvent.change(screen.getByRole("textbox", { name: /Narasi capaian/ }), { target: { value: `${item.narrative} Diperbarui.` } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan perubahan" }));

    await screen.findByText(/Perubahan berhasil disimpan/);
    expect(mocks.saveDraft).toHaveBeenCalledOnce();
    expect(mocks.transition).not.toHaveBeenCalled();
  });

  it("menampilkan bukti dukung wajib sebagai penyebab checklist belum lengkap", async () => {
    const item = structuredClone(monitoringFixtures.find((entry) => entry.code === "MON-2026-058")!);
    item.evidences = [];
    mocks.listForSatker.mockResolvedValue([assignedChecklist(item.id, "BLOCKED", ["Bukti dukung belum tersedia"])]);
    render(<RealizationForm item={item} />);

    expect(await screen.findByText("Bukti dukung belum tersedia")).toBeInTheDocument();
    const evidenceCheck = screen.getByText("Bukti dukung tersedia").closest("li");
    expect(evidenceCheck).toHaveTextContent("Wajib · Belum lengkap");
    const completenessSection = screen.getByRole("heading", { name: "Kelengkapan data" }).closest("section");
    expect(completenessSection?.querySelector("strong")).toHaveTextContent("83%");
  });
});
