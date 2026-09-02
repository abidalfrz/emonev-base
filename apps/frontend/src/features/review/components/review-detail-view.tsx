"use client";

import { ArrowLeft, CheckCircle, ClockCounterClockwise, FilePdf, FileX, Info, LockKey, ShieldCheck, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { FinancialComparisonCard } from "@/features/monitoring/components/financial-comparison-card";
import { formatDateTime, formatPercentage } from "@/lib/format/id";
import { cn } from "@/lib/cn";
import { deviationLabel, getDeviation, getReviewActions, isInPimpinanScope } from "../domain/policy";
import type { ReviewAction } from "../domain/types";
import { ReviewActionDialog } from "./review-action-dialog";
import { useReview } from "./review-provider";

const actionLabels: Record<ReviewAction, string> = { START_REVIEW: "Mulai review", REQUEST_REVISION: "Minta revisi", VERIFY: "Verifikasi", REOPEN: "Re-open" };

export function ReviewDetailView({ id, scenario }: { id: string; scenario?: string }) {
  const { getItem, loading, transition } = useReview();
  const item = getItem(id);
  const [dialogAction, setDialogAction] = useState<Exclude<ReviewAction, "START_REVIEW"> | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState("");
  if (loading) return <div role="status" className="surface-card p-8 text-sm text-muted-foreground">Memuat detail submission…</div>;
  if (!item) return <section className="surface-card p-8 text-center"><h1 className="text-xl font-bold">Submission tidak ditemukan</h1><p className="mt-2 text-sm text-muted-foreground">ID yang diminta tidak tersedia pada mock repository.</p><Link href="/pimpinan/review" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 font-semibold text-white">Kembali ke antrean</Link></section>;
  if (!isInPimpinanScope(item)) return <section className="surface-card border-red-200 p-8 text-center"><span className="mx-auto grid size-12 place-items-center rounded-xl bg-red-50 text-destructive"><LockKey size={25} aria-hidden="true" /></span><p className="mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-destructive">403 · Organization Scope</p><h1 className="mt-2 text-xl font-bold">Submission di luar kewenangan Anda</h1><p className="mt-2 text-sm text-muted-foreground">Pimpinan tidak dapat melihat atau memproses data di luar effective Organization Scope.</p><Link href="/pimpinan/review" className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-border px-4 font-semibold hover:bg-muted">Kembali ke antrean</Link></section>;

  const deviation = getDeviation(item);
  const availableActions = getReviewActions(item);
  const execute = async (action: ReviewAction, input: { reason?: string; note?: string; confirmation?: boolean } = {}) => {
    setPending(true); setActionError(null); setSuccess("");
    try {
      await transition(item.id, action, { ...input, expectedVersion: scenario === "stale" ? Math.max(0, item.version - 1) : item.version });
      setDialogAction(null); setSuccess(`${actionLabels[action]} berhasil. Dashboard, antrean, dan timeline telah diperbarui.`);
    } catch (reason) { setActionError(reason instanceof Error ? reason.message : "Aksi tidak dapat diproses."); }
    finally { setPending(false); }
  };

  return <div>
    <Link href="/pimpinan/review" className="inline-flex min-h-10 items-center gap-2 rounded-lg pr-3 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={18} aria-hidden="true" />Kembali ke antrean</Link>
    <div className="mt-3 flex flex-col justify-between gap-4 xl:flex-row xl:items-start"><div><div className="flex flex-wrap items-center gap-2"><StatusBadge status={item.status} />{item.status === "VERIFIED" && <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2.5 text-xs font-semibold text-success"><ShieldCheck size={15} weight="fill" aria-hidden="true" />Data resmi</span>}</div><h1 className="mt-3 max-w-4xl text-2xl font-bold tracking-tight">{item.activity}</h1><p className="mt-1 text-sm text-muted-foreground">{item.code} · {item.organization} · {item.period} · Revision {item.revisionNumber}</p></div><div className="flex flex-wrap gap-2">{availableActions.map((action) => action === "START_REVIEW" ? <button key={action} type="button" disabled={pending} onClick={() => void execute(action)} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50">{pending ? "Memproses…" : actionLabels[action]}</button> : <button key={action} type="button" onClick={() => { setActionError(null); setDialogAction(action); }} className={cn("min-h-11 rounded-lg px-4 text-sm font-semibold", action === "REQUEST_REVISION" || action === "REOPEN" ? "border border-border bg-card hover:bg-muted" : "bg-primary text-white hover:bg-primary-hover")}>{actionLabels[action]}</button>)}</div></div>

    {item.periodState === "CLOSED" && <div role="status" className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950"><WarningCircle size={22} className="shrink-0" aria-hidden="true" /><div><p className="font-semibold">Periode telah ditutup</p><p className="mt-1 text-xs">Start Review, Request Revision, Verify, dan Re-open dinonaktifkan. Admin harus membuka periode terlebih dahulu.</p></div></div>}
    {item.status === "VERIFIED" && !item.canReopen && <div role="status" className="mt-5 flex gap-3 rounded-xl border border-slate-200 bg-muted p-4"><LockKey size={21} className="shrink-0 text-muted-foreground" aria-hidden="true" /><div><p className="text-sm font-semibold">Re-open tidak tersedia</p><p className="mt-1 text-xs text-muted-foreground">Akun Pimpinan ini tidak memiliki capability re-open untuk submission tersebut. Data resmi tetap read-only.</p></div></div>}
    {success && <div role="status" className="mt-5 flex gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-success"><CheckCircle size={21} className="shrink-0" aria-hidden="true" /><p className="text-sm font-semibold">{success}</p></div>}
    {actionError && !dialogAction && <div role="alert" className="mt-5 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-destructive"><WarningCircle size={21} className="shrink-0" aria-hidden="true" /><div><p className="text-sm font-semibold">Aksi ditolak</p><p className="mt-1 text-xs">{actionError}</p></div></div>}

    <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan evaluasi">{[
      ["Target", formatPercentage(item.target), item.performanceDirection === "HIGHER_IS_BETTER" ? "Semakin tinggi semakin baik" : "Semakin rendah semakin baik"],
      ["Actual", formatPercentage(item.actual), `Periodik ${formatPercentage(item.periodicActual)}`],
      ["Deviasi", deviation.value === null ? "N/A" : `${deviation.value > 0 ? "+" : ""}${deviation.value} pp`, deviationLabel(item.performanceDirection, deviation.favorable)],
      ["Kelengkapan", `${item.completeness}%`, item.completeness === 100 ? "Persyaratan wajib lengkap" : "Masih ada field wajib belum lengkap"],
    ].map(([label, value, helper]) => <article key={label} className="surface-card p-5"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className={cn("tabular-nums mt-2 text-2xl font-bold", label === "Deviasi" && (deviation.favorable ? "text-success" : "text-destructive"))}>{value}</p><p className="mt-3 text-xs text-muted-foreground">{helper}</p></article>)}</section>

    <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,.7fr)]"><div className="space-y-5"><FinancialComparisonCard budget={item.budget} budgetVersion={item.budgetVersion} budgetRealization={item.budgetRealization} financialTarget={item.financialTarget} heading="Perbandingan target dan realisasi keuangan" headingId="review-financial-title" wide />
      <section className="surface-card p-5" aria-labelledby="evaluation-title"><h2 id="evaluation-title" className="text-base font-semibold">Narasi dan evaluasi</h2><dl className="mt-4 space-y-4 text-sm"><div><dt className="font-semibold">Narasi capaian</dt><dd className="mt-1 leading-6 text-muted-foreground">{item.narrative || "Belum diisi."}</dd></div><div><dt className="font-semibold">Penyebab deviasi</dt><dd className="mt-1 leading-6 text-muted-foreground">{item.cause || "Tidak ada penyebab deviasi yang dicatat."}</dd></div><div><dt className="font-semibold">Rencana tindak lanjut</dt><dd className="mt-1 leading-6 text-muted-foreground">{item.followUp || "Tidak ada tindak lanjut yang dicatat."}</dd></div></dl></section>
      <section className="surface-card p-5" aria-labelledby="evidence-title"><h2 id="evidence-title" className="text-base font-semibold">Evidence</h2>{item.evidences.length ? <ul className="mt-4 space-y-2">{item.evidences.map((file) => <li key={file.id} className="flex items-center gap-3 rounded-lg border border-border p-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-red-50 text-destructive"><FilePdf size={21} aria-hidden="true" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold">{file.name}</p><p className="text-xs text-muted-foreground">{Math.round(file.size / 1000)} KB · {file.status === "UPLOADED" ? "Tersedia" : "Gagal diunggah"}</p></div></li>)}</ul> : <div className="mt-4 flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4"><FileX size={22} className="shrink-0 text-warning" aria-hidden="true" /><div><p className="text-sm font-semibold text-amber-950">Evidence tidak tersedia</p><p className="mt-1 text-xs text-amber-800">Pimpinan tetap dapat meminta revisi untuk melengkapi bukti dukung.</p></div></div>}</section></div>

      <aside className="space-y-5"><section className="surface-card p-5" aria-labelledby="identity-title"><h2 id="identity-title" className="text-base font-semibold">Identitas submission</h2><dl className="mt-4 space-y-3 text-sm">{[["Organization", item.organization], ["Program", item.program], ["Indikator", item.indicator], ["Dikirim oleh", item.submittedBy], ["Waktu kirim", formatDateTime(item.submittedAt)], ["Version", String(item.version)]].map(([label, value]) => <div key={label} className="border-b border-border pb-3 last:border-0 last:pb-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>)}</dl></section>
      <section className="surface-card p-5" aria-labelledby="official-title"><div className="flex items-center gap-2"><ShieldCheck size={20} className="text-success" aria-hidden="true" /><h2 id="official-title" className="text-base font-semibold">Revision resmi</h2></div>{item.officialRevisions.length ? <ul className="mt-4 space-y-3">{item.officialRevisions.map((revision) => <li key={`${revision.revisionNumber}-${revision.verifiedAt}`} className="rounded-lg border border-green-200 bg-green-50 p-3"><div className="flex justify-between gap-2"><span className="text-sm font-semibold text-green-950">Revision {revision.revisionNumber}</span><span className="text-xs font-semibold text-success">Immutable</span></div><p className="mt-1 text-xs text-green-800">Verified oleh {revision.verifiedBy} · {formatDateTime(revision.verifiedAt)}</p></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">Belum ada revision berstatus Verified. Data belum dapat digunakan sebagai laporan resmi.</p>}</section>
      <section className="surface-card p-5" aria-labelledby="timeline-title"><div className="flex items-center gap-2"><ClockCounterClockwise size={20} className="text-primary" aria-hidden="true" /><h2 id="timeline-title" className="text-base font-semibold">Workflow timeline</h2></div><ol className="mt-5 space-y-4">{[...item.history].reverse().map((event, index) => <li key={event.id} className="relative pl-7 before:absolute before:left-[7px] before:top-5 before:h-[calc(100%+8px)] before:border-l before:border-border last:before:hidden"><span className={cn("absolute left-0 top-1 size-4 rounded-full border-4 border-card", index === 0 ? "bg-primary" : "bg-slate-300")} /><p className="text-sm font-semibold">{event.action.replaceAll("_", " ")}</p><p className="mt-0.5 text-xs text-muted-foreground">{event.actor} · {formatDateTime(event.occurredAt)}</p>{event.reason && <p className="mt-2 rounded-lg bg-muted p-2 text-xs leading-5">{event.reason}</p>}</li>)}</ol></section></aside></div>

    {scenario === "stale" && <aside className="mt-5 flex gap-3 rounded-xl border border-blue-200 bg-primary-soft p-4 text-blue-950"><Info size={20} className="shrink-0" aria-hidden="true" /><p className="text-xs"><span className="font-semibold">Skenario stale action aktif.</span> Aksi berikutnya menggunakan version lama dan akan ditolak sebagai concurrency conflict.</p></aside>}
    <ReviewActionDialog action={dialogAction} pending={pending} error={actionError} onClose={() => { if (!pending) { setDialogAction(null); setActionError(null); } }} onConfirm={(input) => { if (dialogAction) void execute(dialogAction, input); }} />
  </div>;
}
