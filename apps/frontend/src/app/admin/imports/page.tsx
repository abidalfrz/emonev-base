"use client";

import { CheckCircle, FileArrowUp, FileXls, WarningCircle } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";

import { AdminPage } from "@/features/admin/components/admin-page-state";
import { useAdmin } from "@/features/admin/components/admin-provider";
import type { ImportResourceType } from "@/features/admin/domain/types";

const resources: [ImportResourceType, string][] = [
  ["FULL_WORKBOOK", "Workbook E-Monev lengkap"],
  ["ORGANIZATIONS", "Organisasi"],
  ["PROGRAMS", "Program"],
  ["ACTIVITIES", "Kegiatan"],
  ["SUBACTIVITIES", "Subkegiatan"],
  ["INDICATORS", "Indikator"],
  ["UNITS_OF_MEASURE", "Satuan"],
  ["FUNDING_SOURCES", "Sumber dana"],
];

export default function Page() {
  const { state, uploadImport, confirmImport } = useAdmin();
  const [type, setType] = useState<ImportResourceType>("FULL_WORKBOOK");
  const [file, setFile] = useState<File | null>(null);
  const [clean, setClean] = useState(false);

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    await uploadImport(type, file, clean);
    setFile(null);
  }

  return (
    <AdminPage
      title="Impor Data"
      description="Proses dua tahap: validasi dan preview terlebih dahulu, kemudian konfirmasi baris valid. File tidak pernah langsung menimpa data."
    >
      {state && (
        <div className="space-y-6">
          <section className="surface-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="template-heading"><div><h2 id="template-heading" className="font-bold">Template Excel E-Monev</h2><p className="mt-1 text-sm text-muted-foreground">Unduh workbook lengkap, isi seluruh sheet sesuai petunjuk, lalu unggah untuk validasi dan preview.</p></div><a href="/api/v1/admin/import-templates/full" download className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary-soft"><FileXls size={19} aria-hidden="true" />Unduh template Excel</a></section>
          <form onSubmit={upload} className="surface-card p-5">
            <ol aria-label="Tahap impor" className="mb-6 grid gap-3 text-sm sm:grid-cols-3">
              <li className="rounded-lg border border-primary bg-primary-soft p-3 font-semibold text-primary">1. Pilih file</li>
              <li className="rounded-lg border border-border p-3 font-semibold">2. Validasi & preview</li>
              <li className="rounded-lg border border-border p-3 font-semibold">3. Konfirmasi</li>
            </ol>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-semibold">
                Jenis data
                <select value={type} onChange={(event) => setType(event.target.value as ImportResourceType)} className="min-h-11 min-w-0 rounded-lg border border-border bg-card px-3 font-normal">
                  {resources.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
                File CSV/XLSX
                <input required type="file" accept=".csv,.xlsx" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="min-h-11 min-w-0 max-w-full rounded-lg border border-border bg-card px-3 py-2 font-normal file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1" />
              </label>
            </div>
            <label className="mt-4 flex min-h-11 items-start gap-3 rounded-lg bg-muted p-3 text-sm">
              <input type="checkbox" checked={clean} onChange={(event) => setClean(event.target.checked)} className="mt-1 size-5 shrink-0" />
              <span><b className="block">Simulasikan file tanpa error</b><span className="text-muted-foreground">Khusus preview lokal untuk menguji alur konfirmasi berhasil.</span></span>
            </label>
            <button disabled={!file} className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"><FileArrowUp size={19} aria-hidden="true" />Validasi file</button>
          </form>

          {state.imports.map((job) => {
            const errors = job.rows.flatMap((row) => row.errors);
            return (
              <article key={job.id} className="surface-card min-w-0 overflow-hidden">
                <div className="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 gap-3"><FileXls size={28} className="shrink-0 text-primary" aria-hidden="true" /><div className="min-w-0"><h2 className="break-words font-bold">{job.fileName}</h2><p className="text-xs text-muted-foreground">{job.resourceType}</p></div></div>
                  <span className={job.status === "COMPLETED" ? "status-badge status-verified" : "status-badge status-submitted"}>{job.status === "COMPLETED" ? "Selesai" : "Siap dikonfirmasi"}</span>
                </div>
                <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                  <div className="bg-card p-4"><small className="text-muted-foreground">Total</small><b className="block text-xl">{job.totalRows}</b></div>
                  <div className="bg-card p-4"><small className="text-muted-foreground">Valid</small><b className="block text-xl text-success">{job.validRows}</b></div>
                  <div className="bg-card p-4"><small className="text-muted-foreground">Error</small><b className="block text-xl text-destructive">{job.errorRows}</b></div>
                  <div className="bg-card p-4"><small className="text-muted-foreground">Duplikat</small><b className="block text-xl text-warning">{job.duplicateRows}</b></div>
                </div>
                {job.errorRows > 0 && (
                  <div className="border-t border-border">
                    <h3 className="flex items-center gap-2 px-5 pt-5 font-bold"><WarningCircle size={19} className="text-destructive" aria-hidden="true" />Daftar error</h3>
                    <div className="divide-y divide-border md:hidden">
                      {errors.map((error, index) => (
                        <article key={`${error.rowNumber}-${index}`} className="p-4 text-sm">
                          <div className="flex items-start justify-between gap-3"><p className="font-semibold">Baris {error.rowNumber}</p><code className="rounded bg-muted px-2 py-1 text-xs">{error.field}</code></div>
                          <dl className="mt-3 space-y-3"><div><dt className="text-xs text-muted-foreground">Masalah</dt><dd className="mt-1 text-destructive">{error.problem}</dd></div><div><dt className="text-xs text-muted-foreground">Koreksi</dt><dd className="mt-1">{error.expectedCorrection}</dd></div></dl>
                        </article>
                      ))}
                    </div>
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full min-w-[680px] text-left text-sm"><thead className="text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Baris</th><th className="px-4 py-3">Field</th><th className="px-4 py-3">Masalah</th><th className="px-5 py-3">Koreksi</th></tr></thead><tbody>{errors.map((error, index) => <tr key={`${error.rowNumber}-${index}`} className="border-t border-border"><td className="px-5 py-3">{error.rowNumber}</td><td className="px-4 py-3 font-mono text-xs">{error.field}</td><td className="px-4 py-3 text-destructive">{error.problem}</td><td className="px-5 py-3">{error.expectedCorrection}</td></tr>)}</tbody></table>
                    </div>
                  </div>
                )}
                <div className="flex flex-col justify-between gap-3 border-t border-border p-5 sm:flex-row sm:items-center">
                  <p className="text-xs text-muted-foreground">Hanya {job.validRows} baris valid yang akan ditulis. Baris error tetap ditolak.</p>
                  {job.status !== "COMPLETED" && <button type="button" onClick={() => confirmImport(job.id, job.previewVersion)} disabled={job.validRows === 0} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white disabled:opacity-50"><CheckCircle size={19} aria-hidden="true" />Konfirmasi {job.validRows} baris valid</button>}
                </div>
              </article>
            );
          })}

          {state.imports.length === 0 && <div className="surface-card p-8 text-center"><FileArrowUp size={32} className="mx-auto text-muted-foreground" aria-hidden="true" /><h2 className="mt-3 font-bold">Belum ada preview impor</h2><p className="mt-1 text-sm text-muted-foreground">Pilih file untuk menjalankan validasi pertama.</p></div>}
        </div>
      )}
    </AdminPage>
  );
}
