import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MonitoringProvider } from "./monitoring-provider";
import { SubmissionHistoryView } from "./submission-history-view";

describe("SubmissionHistoryView", () => {
  it("menampilkan submission Satker dan tidak menghitung Draft yang belum pernah dikirim", async () => {
    render(<MonitoringProvider><SubmissionHistoryView /></MonitoringProvider>);
    expect(screen.getByRole("heading", { name: "Riwayat Submission" })).toBeInTheDocument();
    expect((await screen.findAllByText("Peningkatan Layanan Kesehatan Dasar")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Pelatihan Tenaga Kesehatan Puskesmas")).not.toBeInTheDocument();
  });
});
