"use client";

import { ArrowLeft, ArrowRight, Check, CheckCircle, ClockCounterClockwise, Database, FileArrowUp, FileXls, SpinnerGap } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { AdminPage } from "@/features/admin/components/admin-page-state";
import { ImportJobView } from "@/features/admin/components/import-job-view";
import { useAdmin } from "@/features/admin/components/admin-provider";
import type { ImportJob } from "@/features/admin/domain/types";

type WizardStep = 1 | 2 | 3;

const steps = [
  { number: 1, label: "Pilih file" },
  { number: 2, label: "Validasi & preview" },
  { number: 3, label: "Konfirmasi" },
] as const;

export default function Page() {
  const { state, uploadImport, downloadImportTemplate, confirmImport, getImport } = useAdmin();
  const [resumeImportId] = useState(() => new URLSearchParams(window.location.search).get("importId"));
  const [step, setStep] = useState<WizardStep>(1);
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [activeJob, setActiveJob] = useState<ImportJob | null>(null);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState<"upload" | "confirm" | "resume" | null>(resumeImportId ? "resume" : null);
  const [downloading, setDownloading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!resumeImportId) return;
    let active = true;
    getImport(resumeImportId)
      .then((job) => {
        if (!active) return;
        setActiveJob(job);
        setStep(job.status === "READY_FOR_PREVIEW" || job.status === "FAILED" ? 2 : 3);
        setCompleted(job.status !== "READY_FOR_PREVIEW" && job.status !== "FAILED");
      })
      .catch((reason: unknown) => {
        if (active) setLocalError(reason instanceof Error ? reason.message : "Preview import gagal dimuat.");
      })
      .finally(() => { if (active) setBusy(null); });
    return () => { active = false; };
  }, [getImport, resumeImportId]);

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setBusy("upload");
    setLocalError(null);
    try {
      const job = await uploadImport("FULL_WORKBOOK", file);
      setActiveJob(job);
      setStep(2);
      setFile(null);
      setFileInputKey((value) => value + 1);
    } catch (reason) {
      setLocalError(reason instanceof Error ? reason.message : "File gagal divalidasi.");
    } finally {
      setBusy(null);
    }
  }

  async function downloadTemplate() {
    setDownloading(true);
    setLocalError(null);
    try {
      const { blob, fileName } = await downloadImportTemplate();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (reason) {
      setLocalError(reason instanceof Error ? reason.message : "Template gagal diunduh.");
    } finally {
      setDownloading(false);
    }
  }

  async function confirm() {
    if (!activeJob) return;
    setBusy("confirm");
    setLocalError(null);
    try {
      const job = await confirmImport(activeJob.id, activeJob.previewVersion);
      setActiveJob(job);
      setCompleted(true);
    } catch (reason) {
      setLocalError(reason instanceof Error ? reason.message : "Konfirmasi import gagal.");
    } finally {
      setBusy(null);
    }
  }

  function resetWizard() {
    setStep(1);
    setFile(null);
    setActiveJob(null);
    setCompleted(false);
    setLocalError(null);
    setFileInputKey((value) => value + 1);
    window.history.replaceState(null, "", "/admin/imports");
  }

  return (
    <AdminPage
      title="Impor Data"
      description="Validasi workbook, periksa perubahan, lalu konfirmasi sebelum master data ditulis."
      action={<Link href="/admin/imports/history" className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ClockCounterClockwise size={19} aria-hidden="true" />Riwayat impor</Link>}
    >
      {state && (
        <div className="space-y-6">
          <nav className="surface-card p-4 sm:p-5" aria-label="Tahap impor Excel">
            <ol className="grid gap-3 sm:grid-cols-3">
              {steps.map((item) => {
                const isActive = step === item.number;
                const isComplete = step > item.number || completed;
                return (
                  <li key={item.number} aria-current={isActive ? "step" : undefined} className={`flex min-h-14 items-center gap-3 rounded-lg border px-4 py-3 transition-colors ${isActive ? "border-primary bg-primary-soft text-primary" : isComplete ? "border-green-200 bg-green-50 text-green-900" : "border-border bg-card text-muted-foreground"}`}>
                    <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${isActive ? "border-primary bg-primary text-white" : isComplete ? "border-success bg-success text-white" : "border-border bg-muted text-foreground"}`}>{isComplete ? <Check size={15} weight="bold" aria-hidden="true" /> : item.number}</span>
                    <span className="text-sm font-semibold">{item.label}</span>
                  </li>
                );
              })}
            </ol>
          </nav>

          {localError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-destructive">{localError}</div>}
          <div aria-live="polite" className="sr-only">Langkah {step} dari 3. {steps[step - 1].label}.</div>
          {busy === "resume" && <div className="surface-card flex min-h-48 items-center justify-center gap-2 p-6 text-sm text-muted-foreground" aria-busy="true"><SpinnerGap size={20} className="animate-spin" aria-hidden="true" />Memuat preview import…</div>}

          {step === 1 && busy !== "resume" && (
            <form onSubmit={upload} className="surface-card overflow-hidden">
              <div className="border-b border-border p-5"><h2 className="text-lg font-semibold">Pilih workbook E-Monev</h2><p className="mt-1 text-sm text-muted-foreground">Gunakan template resmi agar nama sheet dan struktur kolom dapat dikenali.</p></div>
              <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
                <div className="rounded-lg border border-border bg-muted p-4">
                  <div className="flex items-start gap-3"><FileXls size={24} className="shrink-0 text-primary" aria-hidden="true" /><div><h3 className="font-semibold">Template Excel E-Monev</h3><p className="mt-1 text-sm text-muted-foreground">Unduh workbook lengkap, isi sheet yang diperlukan, lalu unggah kembali di sebelahnya.</p></div></div>
                  <button type="button" onClick={downloadTemplate} disabled={downloading} className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-primary bg-card px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft disabled:cursor-wait disabled:opacity-60"><FileXls size={19} aria-hidden="true" />{downloading ? "Mengunduh…" : "Unduh template Excel"}</button>
                </div>
                <label className="grid content-start gap-2 text-sm font-semibold" htmlFor="import-file">
                  File XLSX <span className="font-normal text-muted-foreground">Wajib, maksimal 32 MB</span>
                  <input key={fileInputKey} id="import-file" required type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="min-h-11 min-w-0 max-w-full cursor-pointer rounded-lg border border-border bg-card px-3 py-2 font-normal file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-muted file:px-3 file:py-1" />
                  {file && <span className="break-all text-xs font-normal text-muted-foreground">Dipilih: {file.name}</span>}
                </label>
              </div>
              <div className="flex justify-end border-t border-border p-5"><button type="submit" disabled={!file || busy === "upload"} className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">{busy === "upload" ? <SpinnerGap size={19} className="animate-spin" aria-hidden="true" /> : <FileArrowUp size={19} aria-hidden="true" />}{busy === "upload" ? "Memvalidasi…" : "Validasi file"}</button></div>
            </form>
          )}

          {step === 2 && activeJob && busy !== "resume" && (
            <div className="space-y-4">
              <ImportJobView job={activeJob} />
              <div className="surface-card flex flex-col-reverse justify-between gap-3 p-5 sm:flex-row sm:items-center">
                <button type="button" onClick={resetWizard} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 font-semibold transition-colors hover:bg-muted"><ArrowLeft size={18} aria-hidden="true" />Pilih file lain</button>
                <button type="button" onClick={() => setStep(3)} disabled={activeJob.validRows === 0 || activeJob.errorRows > 0 || activeJob.status === "FAILED"} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">Lanjut ke konfirmasi<ArrowRight size={18} aria-hidden="true" /></button>
              </div>
            </div>
          )}

          {step === 3 && activeJob && (
            <section className="surface-card overflow-hidden" aria-labelledby="confirmation-heading">
              <div className="border-b border-border p-5"><h2 id="confirmation-heading" className="text-lg font-semibold">{completed ? "Master data berhasil dibuat" : "Konfirmasi penulisan master data"}</h2><p className="mt-1 text-sm text-muted-foreground">{completed ? "Program, Kegiatan, Subkegiatan, Tolok Ukur, dan Indikator sudah tersedia di Master Data. Target, Pagu, Checklist, dan data operasional menunggu pengisian dari Satker dan Pimpinan." : "Periksa ringkasan berikut. Setelah dikonfirmasi, record baru dibuat dan record yang berubah memperoleh versi baru."}</p></div>
              <div className="p-5">
                {completed && <div role="status" aria-atomic="true" className="mb-5 flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900"><CheckCircle size={22} weight="fill" className="shrink-0 text-success" aria-hidden="true" /><div><p className="font-semibold">Master data sudah dibuat</p><p className="mt-1">{activeJob.fileName} telah diproses. Status berikutnya: menunggu pengisian dari Satker dan Pimpinan.</p></div></div>}
                <dl className="grid gap-3 rounded-lg bg-muted p-4 sm:grid-cols-3"><div><dt className="text-xs text-muted-foreground">Nama file</dt><dd className="mt-1 break-words font-semibold">{activeJob.fileName}</dd></div><div><dt className="text-xs text-muted-foreground">Baris valid</dt><dd className="mt-1 font-semibold tabular-nums">{activeJob.validRows}</dd></div><div><dt className="text-xs text-muted-foreground">Perubahan</dt><dd className="mt-1 font-semibold tabular-nums">{activeJob.sections?.reduce((sum, section) => sum + (section.createdRows ?? 0) + (section.updatedRows ?? 0), 0) ?? activeJob.validRows}</dd></div></dl>
              </div>
              <div className="flex flex-col-reverse justify-between gap-3 border-t border-border p-5 sm:flex-row sm:items-center">
                {completed ? <button type="button" onClick={resetWizard} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 font-semibold transition-colors hover:bg-muted"><FileArrowUp size={18} aria-hidden="true" />Impor file lain</button> : <button type="button" onClick={() => setStep(2)} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 font-semibold transition-colors hover:bg-muted"><ArrowLeft size={18} aria-hidden="true" />Kembali ke preview</button>}
                {completed ? <div className="flex flex-col gap-3 sm:flex-row"><Link href="/admin/imports/history" className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ClockCounterClockwise size={18} aria-hidden="true" />Lihat riwayat</Link><Link href="/admin/master-data" className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Database size={18} aria-hidden="true" />Lihat Master Data</Link></div> : <button type="button" onClick={confirm} disabled={busy === "confirm"} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-wait disabled:opacity-60">{busy === "confirm" ? <SpinnerGap size={19} className="animate-spin" aria-hidden="true" /> : <CheckCircle size={19} aria-hidden="true" />}{busy === "confirm" ? "Menyimpan…" : "Konfirmasi & simpan master data"}</button>}
              </div>
            </section>
          )}
        </div>
      )}
    </AdminPage>
  );
}
