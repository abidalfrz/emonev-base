"use client";

import { CheckCircle, FileXls, SpinnerGap, WarningCircle } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";

import { importApprovalApi, type ImportApprovalJob, type ImportApprovalRole } from "./import-approval-api";

const roleCopy = {
  PIMPINAN: {
    eyebrow: "Tahap perencanaan",
    title: "Impor Excel untuk Pimpinan",
    description: "Setujui workbook Admin untuk membentuk Target, Pagu, Checklist, dan Monitoring Item.",
    button: "Proses data perencanaan",
    success: "Data perencanaan berhasil diproses dan diteruskan ke Satker terkait.",
    empty: "Workbook muncul setelah Admin menyelesaikan validasi dan menekan Konfirmasi & simpan master data.",
  },
  SATKER: {
    eyebrow: "Tahap operasional",
    title: "Impor Excel untuk Satker",
    description: "Setujui bagian OPD Anda untuk membentuk Paket, Penawaran, Realisasi, dan metadata Evidence.",
    button: "Proses data operasional",
    success: "Data operasional OPD berhasil diproses. Checklist siap dilanjutkan di website.",
    empty: "Workbook muncul setelah Pimpinan memproses data perencanaan dan menugaskannya ke scope OPD Anda.",
  },
} as const;

export function RoleImportApprovalPage({ role }: { role: ImportApprovalRole }) {
  const [jobs, setJobs] = useState<ImportApprovalJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const copy = roleCopy[role];

  const load = useCallback(async () => {
    setError(null);
    try {
      setJobs(await importApprovalApi.list(role));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Daftar impor gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    let active = true;
    importApprovalApi.list(role)
      .then((items) => { if (active) setJobs(items); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Daftar impor gagal dimuat."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role]);

  async function approve(job: ImportApprovalJob) {
    setSubmitting(job.id);
    setError(null);
    setMessage(null);
    try {
      await importApprovalApi.approve(role, job);
      setMessage(copy.success);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Approval impor gagal diproses.");
    } finally {
      setSubmitting(null);
    }
  }

  return <div className="space-y-6">
    <header>
      <p className="text-xs font-semibold uppercase tracking-[.12em] text-primary">{copy.eyebrow}</p>
      <h1 className="mt-1 text-2xl font-bold">{copy.title}</h1>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{copy.description}</p>
    </header>

    {message && <div role="status" className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle size={20} weight="fill" aria-hidden="true" /><span>{message}</span></div>}
    {error && <div role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-destructive"><WarningCircle size={20} weight="fill" aria-hidden="true" /><span>{error}</span></div>}

    {loading ? <div className="surface-card flex min-h-44 items-center justify-center gap-2 p-6 text-sm text-muted-foreground" aria-busy="true"><SpinnerGap size={20} className="animate-spin" aria-hidden="true" />Memuat antrean impor…</div> : jobs.length === 0 ? <div className="surface-card grid min-h-44 place-items-center p-6 text-center"><div><FileXls size={32} className="mx-auto text-muted-foreground" aria-hidden="true" /><h2 className="mt-3 font-semibold">Belum ada workbook untuk diproses</h2><p className="mt-1 text-sm text-muted-foreground">{copy.empty}</p></div></div> : <div className="space-y-4">
      {jobs.map((job) => {
        const relevant = job.sections?.filter((section) => section.ownerRole === role) ?? [];
        const pending = role === "PIMPINAN" ? job.approvals?.PIMPINAN === "PENDING" : Object.entries(job.approvals ?? {}).some(([key, value]) => key.startsWith("SATKER:") && value === "PENDING");
        const stageRows = relevant.reduce((sum, section) => sum + section.totalRows, 0);
        const stageComplete = relevant.length > 0 && relevant.every((section) => section.status === "COMPLETED");
        const stageStatus = stageStatusLabel(role, pending, stageRows, stageComplete, job.status);
        return <article key={job.id} className="surface-card p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div>
              <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{job.fileName}</h2><span className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-semibold">{stageStatus}</span></div>
              <p className="mt-1 text-xs text-muted-foreground">Diunggah {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(job.createdAt))}</p>
            </div>
            {pending && <button type="button" onClick={() => void approve(job)} disabled={submitting === job.id} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-wait disabled:opacity-60">{submitting === job.id && <SpinnerGap size={18} className="animate-spin" aria-hidden="true" />}{copy.button}</button>}
          </div>
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            <Metric label="Baris tahap ini" value={stageRows} />
            <Metric label="Baris valid" value={relevant.reduce((sum, section) => sum + section.validRows, 0)} />
            <Metric label="Error" value={relevant.reduce((sum, section) => sum + section.errorRows, 0)} />
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">{relevant.map((section) => <span key={section.name} className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground">{section.name}: {section.totalRows === 0 ? "tidak ada data" : section.status === "COMPLETED" ? "selesai" : "menunggu"}</span>)}</div>
        </article>;
      })}
    </div>}
  </div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg border border-border p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-lg font-bold tabular-nums">{value}</dd></div>;
}

function stageStatusLabel(role: ImportApprovalRole, pending: boolean, rows: number, complete: boolean, jobStatus: string) {
  if (pending) return "Menunggu diproses";
  if (rows === 0) return role === "SATKER" ? "Tidak ada data operasional" : "Tidak ada data perencanaan";
  if (!complete) return "Status perlu diperbarui";
  return jobStatus === "COMPLETED" ? "Selesai" : "Tahap ini selesai";
}
