"use client";

import { ArrowLeft, CheckCircle, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { MonitoringChecklist, MonitoringChecklistItem } from "@/features/checklists/domain/types";
import { checklistApi } from "@/features/checklists/services/checklist-api";

const labels: Array<[keyof MonitoringChecklistItem, string]> = [["requirePerformance", "Realisasi kinerja"], ["requireFinancial", "Realisasi keuangan"], ["requireHps", "HPS"], ["requireOffers", "Penawaran terpilih"], ["requireEvidence", "Bukti dukung"]];

export default function SatkerChecklistDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [checklist, setChecklist] = useState<MonitoringChecklist | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    checklistApi.getForSatker(id).then((data) => { if (active) setChecklist(data); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Checklist gagal dimuat."); });
    return () => { active = false; };
  }, [id]);
  async function setConfirmation(item: MonitoringChecklistItem, confirmed: boolean) {
    setBusy(true); setError(null); setMessage(null);
    try {
      const next = await checklistApi.confirm(id, item.id, confirmed, item.confirmation?.version ?? 0);
      const updatedItem = next.items.find((entry) => entry.id === item.id);
      const alreadySubmitted = updatedItem?.submissionStatus === "SUBMITTED" || updatedItem?.submissionStatus === "RESUBMITTED";
      setChecklist(next);
      setMessage(confirmed
        ? alreadySubmitted
          ? "Butir berhasil dikonfirmasi. Laporan sudah dikirim dan siap dilanjutkan oleh Pimpinan."
          : "Butir berhasil dikonfirmasi. Buka Monitoring Item untuk mengirim laporan ke Pimpinan."
        : "Konfirmasi berhasil dibatalkan.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Konfirmasi gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  }
  if (!checklist && !error) return <div role="status" aria-label="Memuat detail checklist" className="h-72 animate-pulse rounded-xl bg-muted" />;
  if (!checklist) return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</div>;
  return (
    <div className="space-y-6">
      <Link href="/satker/checklists" className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-primary hover:underline">
        <ArrowLeft size={18} aria-hidden="true" />Kembali ke Checklist Saya
      </Link>
      <header className="surface-card p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row">
          <div>
            <p className="text-xs font-semibold text-primary">{checklist.code}</p>
            <h1 className="mt-1 text-2xl font-bold">{checklist.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">Periode {checklist.periodId} · {checklist.completedItems}/{checklist.totalItems} butir dikonfirmasi</p>
          </div>
          <div className="self-start rounded-lg border border-border bg-muted px-3 py-2 text-sm font-semibold">
            {checklist.progressStatus === "COMPLETE" ? "Selesai" : checklist.progressStatus === "IN_PROGRESS" ? "Sedang dikerjakan" : "Belum dimulai"}
          </div>
        </div>
      </header>
      <div aria-live="polite">
        {message && <div role="status" className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle size={20} weight="fill" aria-hidden="true" />{message}</div>}
        {error && <div role="alert" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><WarningCircle size={20} weight="fill" aria-hidden="true" />{error}</div>}
      </div>
      <section className="space-y-4" aria-label="Butir checklist">
        {checklist.items.map((item, index) => {
          const unmetRequirements = item.unmetRequirements ?? [];
          const alreadySubmitted = item.submissionStatus === "SUBMITTED" || item.submissionStatus === "RESUBMITTED";
          const editable = item.submissionStatus === "DRAFT" || item.submissionStatus === "REVISION_REQUESTED";
          return (
            <article key={item.id} className="surface-card p-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-bold">{index + 1}</span>
                    <h2 className="font-semibold">{item.activityCode} · {item.indicatorCode}</h2>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">Persyaratan: {labels.filter(([key]) => item[key] === true).map(([, label]) => label).join(", ")}</p>
                  {unmetRequirements.length > 0 && <ul className="mt-3 space-y-1 text-sm text-warning">{unmetRequirements.map((reason) => <li key={reason} className="flex gap-2"><WarningCircle size={18} className="shrink-0" aria-hidden="true" />{reason}</li>)}</ul>}
                </div>
                <div className="flex w-full flex-col gap-2 lg:w-auto lg:min-w-52">
                  {item.readiness === "BLOCKED" ? (
                    <Link href={`/monitoring/${item.monitoringItemId}/realisasi`} className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover">Lengkapi data</Link>
                  ) : item.readiness === "READY_TO_CONFIRM" ? (
                    <button disabled={busy} onClick={() => void setConfirmation(item, true)} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"><CheckCircle size={18} aria-hidden="true" />Konfirmasi selesai</button>
                  ) : (
                    <>
                      <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800"><CheckCircle size={18} weight="fill" aria-hidden="true" />Sudah dikonfirmasi</span>
                      {alreadySubmitted ? (
                        <p role="status" className="text-center text-xs font-medium text-muted-foreground">Laporan sudah dikirim dan menunggu proses Pimpinan.</p>
                      ) : (
                        <Link href={`/monitoring/${item.monitoringItemId}`} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary-soft">Lanjutkan ke submit</Link>
                      )}
                      {editable && <button disabled={busy} onClick={() => void setConfirmation(item, false)} className="min-h-11 cursor-pointer rounded-lg px-4 text-sm font-semibold text-muted-foreground hover:bg-muted disabled:opacity-60">Batalkan konfirmasi</button>}
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
