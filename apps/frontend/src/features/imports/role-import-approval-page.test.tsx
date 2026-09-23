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
});
