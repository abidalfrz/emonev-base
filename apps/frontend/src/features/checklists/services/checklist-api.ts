import type { ChecklistWriteInput, MonitoringChecklist } from "../domain/types";

const baseUrl = "/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body?.error?.message ?? "Permintaan checklist gagal.");
  return body.data as T;
}

function normalizeChecklist(input: MonitoringChecklist): MonitoringChecklist {
  return {
    ...input,
    items: (input.items ?? []).map((item) => ({
      ...item,
      unmetRequirements: item.unmetRequirements ?? [],
    })),
  };
}

export const checklistApi = {
  listForPimpinan: async () => (await request<MonitoringChecklist[]>("/pimpinan/checklists")).map(normalizeChecklist),
  create: async (input: ChecklistWriteInput) => normalizeChecklist(await request<MonitoringChecklist>("/pimpinan/checklists", { method: "POST", body: JSON.stringify(input) })),
  publish: async (id: string) => normalizeChecklist(await request<MonitoringChecklist>(`/pimpinan/checklists/${id}/publish`, { method: "POST" })),
  listForSatker: async () => (await request<MonitoringChecklist[]>("/satker/checklists")).map(normalizeChecklist),
  getForSatker: async (id: string) => normalizeChecklist(await request<MonitoringChecklist>(`/satker/checklists/${id}`)),
  confirm: async (checklistId: string, itemId: string, confirmed: boolean, version: number) => normalizeChecklist(await request<MonitoringChecklist>(`/satker/checklists/${checklistId}/items/${itemId}/confirmation`, { method: "PUT", body: JSON.stringify({ confirmed, version }) })),
};
