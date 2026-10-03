import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RoleImportApprovalPage } from "./role-import-approval-page";

const list = vi.hoisted(() => vi.fn());

vi.mock("./import-approval-api", () => ({
  importApprovalApi: {
    list,
    approve: vi.fn(),
  },
}));

describe("RoleImportApprovalPage", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([]);
  });

  it("menjelaskan prasyarat antrean impor Pimpinan pada empty state", async () => {
    render(<RoleImportApprovalPage role="PIMPINAN" />);

    expect(await screen.findByText("Belum ada workbook untuk diproses")).toBeInTheDocument();
    expect(screen.getByText(/Admin menyelesaikan validasi dan menekan Konfirmasi & simpan master data/)).toBeInTheDocument();
  });

  it("menjelaskan tahap Satker tanpa baris tanpa status yang kontradiktif", async () => {
    list.mockResolvedValue([{
      id: "import-planning-only",
      fileName: "planning-only.xlsx",
      status: "COMPLETED",
      previewVersion: "preview-1",
      totalRows: 3,
      validRows: 3,
      errorRows: 0,
      createdAt: "2026-10-03T00:00:00Z",
      approvals: { ADMIN: "COMPLETED", PIMPINAN: "COMPLETED" },
      sections: [
        { name: "Paket", ownerRole: "SATKER", status: "COMPLETED", totalRows: 0, validRows: 0, errorRows: 0 },
        { name: "Penawaran", ownerRole: "SATKER", status: "COMPLETED", totalRows: 0, validRows: 0, errorRows: 0 },
      ],
    }]);

    render(<RoleImportApprovalPage role="SATKER" />);

    expect(await screen.findByText("Tidak ada data operasional")).toBeInTheDocument();
    expect(screen.getByText("Paket: tidak ada data")).toBeInTheDocument();
    expect(screen.getByText("Penawaran: tidak ada data")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Proses data operasional" })).not.toBeInTheDocument();
  });
});
