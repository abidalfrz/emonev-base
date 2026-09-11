"use client";

import { ClockCounterClockwise, MagnifyingGlass } from "@phosphor-icons/react";
import { useState } from "react";

import { AdminPage } from "@/features/admin/components/admin-page-state";
import { useAdmin } from "@/features/admin/components/admin-provider";

export default function Page() {
  const { state } = useAdmin();
  const [query, setQuery] = useState("");
  const [entity, setEntity] = useState("ALL");
  const [selected, setSelected] = useState<string | null>(null);
  const rows = state?.auditEvents.filter(
    (event) =>
      (entity === "ALL" || event.entityType === entity) &&
      `${event.action} ${event.actor} ${event.entityId}`.toLowerCase().includes(query.toLowerCase()),
  ) ?? [];
  const detail = state?.auditEvents.find((event) => event.id === selected);

  return (
    <AdminPage
      title="Audit Trail"
      description="Riwayat append-only untuk perubahan konfigurasi, workflow, dan impor. Data sensitif tidak ditampilkan pada payload audit."
    >
      {state && (
        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
          <section className="surface-card min-w-0 overflow-hidden">
            <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[1fr_220px]">
              <label className="relative">
                <span className="sr-only">Cari audit</span>
                <MagnifyingGlass size={18} className="absolute left-3 top-3.5 text-muted-foreground" aria-hidden="true" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari aksi, aktor, atau ID" className="min-h-11 w-full rounded-lg border border-border pl-10 pr-3" />
              </label>
              <label>
                <span className="sr-only">Filter entity</span>
                <select value={entity} onChange={(event) => setEntity(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-card px-3">
                  <option value="ALL">Semua entity</option>
                  {[...new Set(state.auditEvents.map((event) => event.entityType))].map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
            </div>

            <div className="divide-y divide-border md:hidden">
              {rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  aria-pressed={selected === row.id}
                  onClick={() => setSelected(row.id)}
                  className="min-h-11 w-full p-4 text-left hover:bg-muted/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{row.action}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{row.actor}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">{row.entityType}</span>
                  </div>
                  <p className="mt-3 break-all text-xs text-muted-foreground">{row.entityId}</p>
                  <time className="mt-2 block text-xs text-muted-foreground">{new Date(row.occurredAt).toLocaleString("id-ID")}</time>
                </button>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Waktu</th><th className="px-4 py-3">Aksi</th><th className="px-4 py-3">Aktor</th><th className="px-5 py-3">Entity</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-4 whitespace-nowrap"><button type="button" onClick={() => setSelected(row.id)} className="min-h-11 text-left">{new Date(row.occurredAt).toLocaleString("id-ID")}</button></td>
                      <td className="px-4 py-4 font-semibold">{row.action}</td>
                      <td className="px-4 py-4">{row.actor}</td>
                      <td className="px-5 py-4">{row.entityType}<small className="block text-muted-foreground">{row.entityId}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length === 0 && <p className="p-8 text-center text-muted-foreground">Tidak ada event yang cocok dengan filter.</p>}
          </section>

          <aside className="surface-card h-fit min-w-0 p-5 xl:sticky xl:top-24">
            <h2 className="flex items-center gap-2 font-bold"><ClockCounterClockwise size={21} className="text-primary" aria-hidden="true" />Detail event</h2>
            {detail ? (
              <dl className="mt-5 min-w-0 space-y-4 text-sm">
                <div><dt className="text-xs text-muted-foreground">Request ID</dt><dd className="break-all font-mono text-xs">{detail.requestId}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Aksi & entity</dt><dd className="font-semibold">{detail.action} · {detail.entityType}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Alasan</dt><dd>{detail.reason ?? "Tidak ada alasan tambahan"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Nilai sebelumnya</dt><dd><pre className="mt-1 max-w-full overflow-x-auto rounded-lg bg-muted p-3 text-xs">{JSON.stringify(detail.previousValue, null, 2)}</pre></dd></div>
                <div><dt className="text-xs text-muted-foreground">Nilai baru</dt><dd><pre className="mt-1 max-w-full overflow-x-auto rounded-lg bg-muted p-3 text-xs">{JSON.stringify(detail.newValue, null, 2)}</pre></dd></div>
              </dl>
            ) : (
              <p className="mt-5 text-sm text-muted-foreground">Pilih satu baris untuk melihat metadata dan perubahan nilai.</p>
            )}
          </aside>
        </div>
      )}
    </AdminPage>
  );
}
