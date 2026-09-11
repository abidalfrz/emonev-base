"use client";

import { Buildings, Power, TreeStructure } from "@phosphor-icons/react";

import { AdminPage } from "@/features/admin/components/admin-page-state";
import { useAdmin } from "@/features/admin/components/admin-provider";

export default function Page() {
  const { state, toggleOrganization } = useAdmin();

  const depth = (id: string) => {
    let level = 0;
    let item = state?.organizations.find((organization) => organization.id === id);
    while (item?.parentId) {
      level += 1;
      item = state?.organizations.find((organization) => organization.id === item?.parentId);
    }
    return level;
  };

  const levelLabel = (level: number) =>
    level === 0 ? "Instansi induk" : level === 1 ? "OPD" : "Unit/Satker";

  return (
    <AdminPage
      title="Struktur Organisasi"
      description="Satu instansi induk dengan OPD/Satker di bawahnya. Unit nonaktif dipertahankan agar histori laporan tidak rusak."
    >
      {state && (
        <div className="surface-card overflow-hidden">
          <div className="flex items-center gap-3 border-b border-border p-5">
            <TreeStructure size={22} className="text-primary" aria-hidden="true" />
            <div>
              <h2 className="font-bold">Hierarki organisasi</h2>
              <p className="text-xs text-muted-foreground">{state.organizations.length} unit terdaftar</p>
            </div>
          </div>

          <div className="divide-y divide-border lg:hidden">
            {state.organizations.map((item) => {
              const level = depth(item.id);
              return (
                <article key={item.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <Buildings size={21} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">{item.name}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{item.code} · {item.label}</p>
                    </div>
                    <span className={`status-badge shrink-0 ${item.status === "ACTIVE" ? "status-verified" : "status-draft"}`}>
                      {item.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-muted p-3 text-sm">
                    <div><dt className="text-xs text-muted-foreground">Level</dt><dd className="mt-1 font-semibold">{levelLabel(level)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Pengguna</dt><dd className="mt-1 font-semibold tabular-nums">{item.userCount}</dd></div>
                  </dl>
                  <button
                    type="button"
                    disabled={!item.parentId}
                    onClick={() => toggleOrganization(item.id)}
                    className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Power size={17} aria-hidden="true" />
                    {item.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </article>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th className="px-5 py-3">Kode & unit</th><th className="px-4 py-3">Level</th><th className="px-4 py-3">Pengguna</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Aksi</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.organizations.map((item) => {
                  const level = depth(item.id);
                  return (
                    <tr key={item.id}>
                      <td className="px-5 py-4"><div className="flex items-center gap-3" style={{ paddingLeft: Math.min(level, 3) * 24 }}><Buildings size={19} className="shrink-0 text-primary" aria-hidden="true" /><div><b className="block">{item.name}</b><small className="text-muted-foreground">{item.code} · {item.label}</small></div></div></td>
                      <td className="px-4 py-4">{levelLabel(level)}</td>
                      <td className="px-4 py-4 tabular-nums">{item.userCount}</td>
                      <td className="px-4 py-4"><span className={item.status === "ACTIVE" ? "status-badge status-verified" : "status-badge status-draft"}>{item.status === "ACTIVE" ? "Aktif" : "Nonaktif"}</span></td>
                      <td className="px-5 py-4 text-right"><button type="button" disabled={!item.parentId} onClick={() => toggleOrganization(item.id)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-40"><Power size={17} aria-hidden="true" />{item.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminPage>
  );
}
