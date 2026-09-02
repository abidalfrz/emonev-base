import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AdminProvider } from "@/features/admin/components/admin-provider";
import Page from "./page";

describe("halaman Master Data Admin", () => {
  beforeEach(() => window.localStorage.clear());

  function renderPage() {
    return render(
      <AdminProvider>
        <Page />
      </AdminProvider>,
    );
  }

  it("meminta OPD sebelum menampilkan Program", async () => {
    renderPage();

    expect(await screen.findByText("Pilih OPD terlebih dahulu")).toBeInTheDocument();
    expect(screen.queryByText("Program Pelayanan Kesehatan")).not.toBeInTheDocument();
  });

  it("memfilter hierarki master data berdasarkan OPD aktif", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.selectOptions(await screen.findByLabelText("OPD aktif"), "org-health");
    expect(await screen.findByText("Program Pelayanan Kesehatan")).toBeInTheDocument();
    expect(screen.queryByText("Program Pengelolaan Pendidikan")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("OPD aktif"), "org-edu");
    expect(await screen.findByText("Program Pengelolaan Pendidikan")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Program Pelayanan Kesehatan")).not.toBeInTheDocument();
    });
  });

  it("membuka Satuan sebagai referensi global tanpa OPD", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("tab", { name: "Satuan" }));
    expect(screen.getByText("Referensi global")).toBeInTheDocument();
    expect(screen.getByText("Persen")).toBeInTheDocument();
  });
});
