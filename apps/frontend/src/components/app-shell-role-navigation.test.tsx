import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminShell } from "@/features/admin/components/admin-shell";
import { PreviewSessionProvider } from "@/features/auth/preview-session";
import { PimpinanShell } from "@/features/review/components/pimpinan-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/pimpinan/planning",
  useRouter: () => ({ replace: vi.fn() }),
}));

describe("navigasi kewenangan planning", () => {
  beforeEach(() => window.localStorage.clear());

  it("menampilkan Target & Anggaran hanya pada navigasi Pimpinan", async () => {
    window.localStorage.setItem("emonev.mock.session.v1", "PIMPINAN");
    render(
      <PreviewSessionProvider>
        <PimpinanShell><h1>Planning Pimpinan</h1></PimpinanShell>
      </PreviewSessionProvider>,
    );

    expect(
      await screen.findByRole("link", { name: "Target & Anggaran" }),
    ).toHaveAttribute("href", "/pimpinan/planning");
  });

  it("tidak menawarkan Target & Anggaran pada navigasi Admin", async () => {
    window.localStorage.setItem("emonev.mock.session.v1", "ADMIN");
    render(
      <PreviewSessionProvider>
        <AdminShell><h1>Administrasi</h1></AdminShell>
      </PreviewSessionProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Administrasi" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Target & Anggaran" })).not.toBeInTheDocument();
  });
});
