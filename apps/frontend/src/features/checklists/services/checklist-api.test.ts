import { afterEach, describe, expect, it, vi } from "vitest";
import { checklistApi } from "./checklist-api";

afterEach(() => vi.unstubAllGlobals());

describe("checklistApi", () => {
  it("mengambil checklist terbit milik Satker", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ id: "checklist-1", title: "Triwulan II", items: [] }] }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await checklistApi.listForSatker();
    expect(result[0]?.id).toBe("checklist-1");
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/satker/checklists", expect.objectContaining({ credentials: "include" }));
  });

  it("mengirim optimistic version saat Satker mengonfirmasi butir", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { id: "checklist-1", items: [] } }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    await checklistApi.confirm("checklist-1", "item-1", true, 2);
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/satker/checklists/checklist-1/items/item-1/confirmation", expect.objectContaining({ method: "PUT", body: JSON.stringify({ confirmed: true, version: 2 }) }));
  });

  it("menormalisasi unmetRequirements null dari backend menjadi array kosong", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { id: "checklist-1", items: [{ id: "item-1", unmetRequirements: null }] } }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await checklistApi.getForSatker("checklist-1");

    expect(result.items[0]?.unmetRequirements).toEqual([]);
  });
});
