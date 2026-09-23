import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MonitoringChecklist } from "@/features/checklists/domain/types";
import SatkerChecklistDetailPage from "./page";

const mocks = vi.hoisted(() => ({
  getForSatker: vi.fn(),
  confirm: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "checklist-1" }) }));
vi.mock("@/features/checklists/services/checklist-api", () => ({
  checklistApi: { ...mocks },
}));

const checklist = (readiness: "READY_TO_CONFIRM" | "CONFIRMED"): MonitoringChecklist => ({
  id: "checklist-1",
  code: "CHK-MANUAL-001",
  title: "Checklist uji pipeline penuh",
  organizationId: "org-health",
  fiscalYearId: "fy-2026",
  periodId: "period-q2",
  dueAt: "2026-12-31T00:00:00Z",
  status: "PUBLISHED",
  version: 2,
  completedItems: readiness === "CONFIRMED" ? 1 : 0,
  totalItems: 1,
  progressStatus: readiness === "CONFIRMED" ? "COMPLETE" : "NOT_STARTED",
  isOverdue: false,
  items: [{
    id: "item-1",
    monitoringItemId: "monitor-health",
    activityCode: "1.02.01.2.01",
    subactivityCode: "1.02.01.2.01.01",
    indicatorCode: "IK-001",
    required: true,
    requirePerformance: true,
    requireFinancial: true,
    requireHps: true,
    requireOffers: true,
    requireEvidence: false,
    readiness,
    unmetRequirements: [],
    submissionStatus: "SUBMITTED",
    confirmation: readiness === "CONFIRMED" ? { confirmed: true, confirmedBy: "user-satker", confirmedAt: "2026-09-23T12:00:00Z", version: 1, operationalVersion: 4 } : null,
  }],
});

describe("detail checklist Satker", () => {
  beforeEach(() => {
    mocks.getForSatker.mockReset().mockResolvedValue(checklist("READY_TO_CONFIRM"));
    mocks.confirm.mockReset().mockResolvedValue(checklist("CONFIRMED"));
  });

  it("memulihkan konfirmasi tertinggal pada laporan yang sudah dikirim", async () => {
    const user = userEvent.setup();
    render(<SatkerChecklistDetailPage />);

    await user.click(await screen.findByRole("button", { name: "Konfirmasi selesai" }));

    expect(mocks.confirm).toHaveBeenCalledWith("checklist-1", "item-1", true, 0);
    expect(await screen.findByText(/Laporan sudah dikirim dan siap dilanjutkan oleh Pimpinan/)).toBeInTheDocument();
    expect(screen.getByText(/butir dikonfirmasi/, { selector: "p" })).toHaveTextContent("1/1 butir dikonfirmasi");
    expect(screen.getByText(/menunggu proses Pimpinan/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Batalkan konfirmasi" })).not.toBeInTheDocument();
  });
});
