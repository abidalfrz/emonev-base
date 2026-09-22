import { afterEach, describe, expect, it, vi } from "vitest";

import { HttpAdminRepository } from "./http-admin-repository";

afterEach(() => vi.unstubAllGlobals());

describe("HttpAdminRepository download template", () => {
  it("mengembalikan blob XLSX dan nama file dari response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("PK workbook", {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="template-uji.xlsx"',
      },
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await new HttpAdminRepository("/api/v1").downloadImportTemplate();

    expect(result.fileName).toBe("template-uji.xlsx");
    expect(result.blob.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/admin/import-templates/full", { credentials: "include" });
  });

  it("menampilkan pesan JSON dan tidak menganggapnya sebagai file", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: "Silakan login untuk melanjutkan." } }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    })));

    await expect(new HttpAdminRepository("/api/v1").downloadImportTemplate())
      .rejects.toThrow("Silakan login untuk melanjutkan.");
  });
});
