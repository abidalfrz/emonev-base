import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AdminProvider } from "@/features/admin/components/admin-provider";
import Page from "./page";

const storageKey = "e-monev:admin:v7";

describe("halaman Pengguna & Role Admin", () => {
  beforeEach(() => window.localStorage.clear());

  function renderPage() {
    return render(
      <AdminProvider>
        <Page />
      </AdminProvider>,
    );
  }

  function cardFor(name: string) {
    const heading = screen.getByRole("heading", { name });
    const card = heading.closest("article");
    if (!card) throw new Error(`Kartu ${name} tidak ditemukan.`);
    return within(card);
  }

  it("hanya menampilkan pemilih scope OPD untuk role Satker", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Rina Wulandari" });
    expect(cardFor("Rina Wulandari").queryByRole("combobox", { name: /Scope OPD/ })).not.toBeInTheDocument();
    expect(cardFor("Rina Wulandari").getByText(/Terpasang otomatis untuk Admin/)).toBeInTheDocument();
    expect(cardFor("Arif Pratama").queryByRole("combobox", { name: /Scope OPD/ })).not.toBeInTheDocument();
    expect(cardFor("Dewi Anggraini").getByRole("combobox", { name: /Scope OPD/ })).toHaveValue("org-health");
  });

  it("memasang scope institusi otomatis ketika Satker diubah menjadi Pimpinan", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole("heading", { name: "Dewi Anggraini" });
    const card = cardFor("Dewi Anggraini");
    await user.selectOptions(card.getByRole("combobox", { name: /Role/ }), "PIMPINAN");

    expect(card.queryByRole("combobox", { name: /Scope OPD/ })).not.toBeInTheDocument();
    expect(card.getByText(/Terpasang otomatis untuk Pimpinan/)).toBeInTheDocument();
    await user.click(card.getByRole("button", { name: "Simpan" }));

    expect(await card.findByRole("status")).toHaveTextContent("scope institusi otomatis");
    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}") as {
        users?: Array<{ id: string; role: string; scopeIds: string[]; scopeMode: string }>;
      };
      expect(stored.users?.find((item) => item.id === "usr-satker-1")).toEqual(expect.objectContaining({
        role: "PIMPINAN",
        scopeIds: ["org-root"],
        scopeMode: "SELF_AND_DESCENDANTS",
      }));
    });
  });

  it("meminta scope OPD ketika Pimpinan diubah menjadi Satker", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole("heading", { name: "Arif Pratama" });
    const card = cardFor("Arif Pratama");
    await user.selectOptions(card.getByRole("combobox", { name: /Role/ }), "SATKER");
    const scope = card.getByRole("combobox", { name: /Scope OPD/ });
    await user.selectOptions(scope, "org-social");
    await user.click(card.getByRole("button", { name: "Simpan" }));

    expect(await card.findByRole("status")).toHaveTextContent("scope OPD berhasil disimpan");
    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}") as {
        users?: Array<{ id: string; role: string; scopeIds: string[]; scopeMode: string }>;
      };
      expect(stored.users?.find((item) => item.id === "usr-pimpinan")).toEqual(expect.objectContaining({
        role: "SATKER",
        scopeIds: ["org-social"],
        scopeMode: "SELF",
      }));
    });
  });
});
