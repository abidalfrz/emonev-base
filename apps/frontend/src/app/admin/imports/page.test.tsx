import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ImportJob } from "@/features/admin/domain/types";
import Page from "./page";

const mocks = vi.hoisted(() => ({
  uploadImport: vi.fn(),
  confirmImport: vi.fn(),
  getImport: vi.fn(),
  downloadImportTemplate: vi.fn(),
}));

vi.mock("@/features/admin/components/admin-provider", () => ({
  useAdmin: () => ({ state: {}, ...mocks }),
}));

const previewJob: ImportJob = {
  id: "import-1",
  resourceType: "FULL_WORKBOOK",
  fileName: "workbook-baru.xlsx",
  status: "READY_FOR_PREVIEW",
  totalRows: 3,
  validRows: 3,
  errorRows: 0,
  duplicateRows: 0,
  previewVersion: "preview-1",
  rows: [],
  sections: [{ name: "Struktur", status: "READY", totalRows: 3, validRows: 3, warningRows: 0, errorRows: 0, createdRows: 2, updatedRows: 1, unchangedRows: 0 }],
  createdAt: "2026-09-22T08:00:00Z",
};

describe("wizard impor Excel", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/admin/imports");
    mocks.uploadImport.mockReset().mockResolvedValue(previewJob);
    mocks.confirmImport.mockReset().mockResolvedValue({ ...previewJob, status: "AWAITING_APPROVAL" });
    mocks.getImport.mockReset();
    mocks.downloadImportTemplate.mockReset();
  });

  it("menjalankan pilih file, preview, konfirmasi, lalu sukses secara berurutan", async () => {
    const user = userEvent.setup();
    render(<Page />);

    expect(screen.getByText("Pilih file").closest("li")).toHaveAttribute("aria-current", "step");
    await user.upload(screen.getByLabelText(/File XLSX/), new File(["PK"], "workbook-baru.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    fireEvent.submit(screen.getByRole("button", { name: "Validasi file" }).closest("form")!);

    await waitFor(() => expect(mocks.uploadImport).toHaveBeenCalled());
    expect(await screen.findByText("Preview per sheet")).toBeInTheDocument();
    expect(screen.getByText("Validasi & preview").closest("li")).toHaveAttribute("aria-current", "step");
    await user.click(screen.getByRole("button", { name: /Lanjut ke konfirmasi/ }));

    expect(screen.getByRole("heading", { name: "Konfirmasi penulisan master data" })).toBeInTheDocument();
    expect(screen.getByText("Konfirmasi").closest("li")).toHaveAttribute("aria-current", "step");
    await user.click(screen.getByRole("button", { name: /Konfirmasi & simpan master data/ }));

    await waitFor(() => expect(mocks.confirmImport).toHaveBeenCalledWith("import-1", "preview-1"));
    expect(await screen.findByRole("heading", { name: "Master data berhasil dibuat" })).toBeInTheDocument();
    expect(screen.getAllByText(/menunggu pengisian dari Satker dan Pimpinan/i)).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Impor file lain/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Lihat riwayat/ })).toHaveAttribute("href", "/admin/imports/history");
    expect(screen.getByRole("link", { name: /Lihat Master Data/ })).toHaveAttribute("href", "/admin/master-data");
  });
});
