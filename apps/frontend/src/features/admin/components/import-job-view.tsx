import { CheckCircle, FileXls, WarningCircle } from "@phosphor-icons/react";

import type { ImportJob, ImportJobStatus } from "../domain/types";

const statusPresentation: Record<ImportJobStatus, { label: string; className: string }> = {
  UPLOADED: { label: "File diterima", className: "status-submitted" },
  VALIDATING: { label: "Sedang divalidasi", className: "status-in-review" },
  READY_FOR_PREVIEW: { label: "Siap dikonfirmasi", className: "status-submitted" },
  AWAITING_APPROVAL: { label: "Menunggu pengisian dari Satker dan Pimpinan", className: "status-in-review" },
  IMPORTING: { label: "Sedang diimpor", className: "status-in-review" },
  COMPLETED: { label: "Selesai", className: "status-verified" },
  FAILED: { label: "Validasi gagal", className: "status-revision-requested" },
};

export function ImportStatusBadge({ status }: { status: ImportJobStatus }) {
  const presentation = statusPresentation[status];
  return <span className={`status-badge ${presentation.className}`}>{presentation.label}</span>;
}

export function ImportJobView({ job, showHeader = true }: { job: ImportJob; showHeader?: boolean }) {
  const errors = job.rows.flatMap((row) => row.errors);
  return (
    <article className="surface-card min-w-0 overflow-hidden">
      {showHeader && (
        <div className="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-start">
          <div className="flex min-w-0 gap-3">
            <FileXls size={28} className="shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="break-words font-bold">{job.fileName}</h2>
              <p className="mt-1 text-xs text-muted-foreground">Diunggah {new Date(job.createdAt).toLocaleString("id-ID")}</p>
            </div>
          </div>
          <ImportStatusBadge status={job.status} />
        </div>
      )}
      <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        <div className="bg-card p-4"><dt className="text-xs text-muted-foreground">Total</dt><dd className="mt-1 text-xl font-bold tabular-nums">{job.totalRows}</dd></div>
        <div className="bg-card p-4"><dt className="text-xs text-muted-foreground">Valid</dt><dd className="mt-1 text-xl font-bold tabular-nums text-success">{job.validRows}</dd></div>
        <div className="bg-card p-4"><dt className="text-xs text-muted-foreground">Error</dt><dd className="mt-1 text-xl font-bold tabular-nums text-destructive">{job.errorRows}</dd></div>
        <div className="bg-card p-4"><dt className="text-xs text-muted-foreground">Duplikat</dt><dd className="mt-1 text-xl font-bold tabular-nums text-warning">{job.duplicateRows}</dd></div>
      </dl>
      {job.sections && job.sections.length > 0 && (
        <div className="border-t border-border p-5">
          <h3 className="font-bold">Preview per sheet</h3>
          <p className="mt-1 text-xs text-muted-foreground">Create menambah record baru, update menaikkan versi record, dan tetap tidak menulis ulang data.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {job.sections.map((section) => (
              <section key={section.name} className="rounded-lg border border-border p-3 text-sm" aria-label={`Sheet ${section.name}`}>
                <div className="flex items-start justify-between gap-3">
                  <b className="break-words">{section.name}</b>
                  <span className={`status-badge ${section.errorRows > 0 ? "status-revision-requested" : "status-verified"}`}>
                    {section.errorRows > 0 ? `${section.errorRows} error` : "Valid"}
                  </span>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div><dt className="text-xs text-muted-foreground">Create</dt><dd className="font-semibold tabular-nums">{section.createdRows ?? 0}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Update</dt><dd className="font-semibold tabular-nums">{section.updatedRows ?? 0}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Tetap</dt><dd className="font-semibold tabular-nums">{section.unchangedRows ?? 0}</dd></div>
                </dl>
              </section>
            ))}
          </div>
        </div>
      )}
      {errors.length > 0 && (
        <div className="border-t border-border">
          <h3 className="flex items-center gap-2 px-5 pt-5 font-bold"><WarningCircle size={19} className="text-destructive" aria-hidden="true" />Daftar error</h3>
          <div className="divide-y divide-border md:hidden">
            {errors.map((error, index) => (
              <article key={`${error.rowNumber}-${error.field}-${index}`} className="p-4 text-sm">
                <div className="flex items-start justify-between gap-3"><p className="font-semibold">Baris {error.rowNumber}</p><code className="rounded bg-muted px-2 py-1 text-xs">{error.field}</code></div>
                <dl className="mt-3 space-y-3"><div><dt className="text-xs text-muted-foreground">Masalah</dt><dd className="mt-1 text-destructive">{error.problem}</dd></div><div><dt className="text-xs text-muted-foreground">Koreksi</dt><dd className="mt-1">{error.expectedCorrection}</dd></div></dl>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Baris</th><th className="px-4 py-3">Field</th><th className="px-4 py-3">Masalah</th><th className="px-5 py-3">Koreksi</th></tr></thead>
              <tbody>{errors.map((error, index) => <tr key={`${error.rowNumber}-${error.field}-${index}`} className="border-t border-border"><td className="px-5 py-3">{error.rowNumber}</td><td className="px-4 py-3 font-mono text-xs">{error.field}</td><td className="px-4 py-3 text-destructive">{error.problem}</td><td className="px-5 py-3">{error.expectedCorrection}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      )}
      {job.errorRows === 0 && job.validRows > 0 && (
        <div className="flex items-start gap-2 border-t border-border bg-primary-soft p-4 text-sm text-primary">
          <CheckCircle size={20} weight="fill" className="shrink-0" aria-hidden="true" />
          <p>File lolos validasi dan siap dilanjutkan ke tahap konfirmasi.</p>
        </div>
      )}
    </article>
  );
}
