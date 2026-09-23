export type ImportApprovalRole = "PIMPINAN" | "SATKER";
export type ImportApprovalSection = { name: string; ownerRole: ImportApprovalRole | "ADMIN"; status: string; totalRows: number; validRows: number; errorRows: number };
export type ImportApprovalJob = { id: string; fileName: string; status: string; previewVersion: string; totalRows: number; validRows: number; errorRows: number; createdAt: string; approvals?: Record<string, string>; sections?: ImportApprovalSection[] };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: "include", ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const body = await response.json();
  if (!response.ok) throw new Error(body?.error?.message ?? "Permintaan impor gagal diproses.");
  return body.data as T;
}

export const importApprovalApi = {
  list(role: ImportApprovalRole) {
    return request<ImportApprovalJob[]>(`/api/v1/${role.toLowerCase()}/imports`);
  },
  approve(role: ImportApprovalRole, job: ImportApprovalJob) {
    return request<ImportApprovalJob>(`/api/v1/${role.toLowerCase()}/imports/${encodeURIComponent(job.id)}/approve`, { method: "POST", body: JSON.stringify({ previewVersion: job.previewVersion }) });
  },
};
