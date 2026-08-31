import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PreviewSessionProvider } from "@/features/auth/preview-session";
import { SatkerShell } from "./satker-shell";

vi.mock("next/navigation", () => ({ usePathname: () => "/monitoring", useRouter: () => ({ replace: vi.fn() }) }));

describe("SatkerShell", () => {
  beforeEach(() => window.localStorage.setItem("emonev.mock.session.v1", "SATKER"));

  it("merender navigation berdasarkan role Satker", async () => {
    render(<PreviewSessionProvider><SatkerShell><h1>Konten pengujian</h1></SatkerShell></PreviewSessionProvider>);
    expect(await screen.findByRole("complementary", { name: "Navigasi Satker" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Konten pengujian" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Monitoring Saya" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Pelaporan" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Riwayat Submission" })).toHaveAttribute("href", "/submissions");
    expect(screen.getByRole("link", { name: "Laporan" })).toHaveAttribute("href", "/reports");
  });
});
