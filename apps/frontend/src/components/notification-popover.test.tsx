import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { NotificationPopover } from "./notification-popover";

describe("NotificationPopover", () => {
  it("menampilkan notifikasi dummy sesuai role ketika di-hover", async () => {
    const user = userEvent.setup();
    render(<NotificationPopover role="SATKER" />);

    const trigger = screen.getByRole("button", { name: "Notifikasi, 2 belum dibaca" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.hover(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog", { name: "Daftar notifikasi" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Revisi laporan diminta/ })).toHaveAttribute(
      "href",
      "/monitoring/MON-2026-044",
    );
  });

  it("dapat dibuka melalui klik dan ditutup dengan Escape", async () => {
    const user = userEvent.setup();
    render(<NotificationPopover role="PIMPINAN" />);

    const trigger = screen.getByRole("button", { name: "Notifikasi, 2 belum dibaca" });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
