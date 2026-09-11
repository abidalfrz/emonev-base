"use client";

import { ArrowLeft, CheckCircle, FileText, PencilSimple, Target, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { getAllowedActions, getCompleteness } from "../domain/policy";
import { FinancialComparisonCard } from "./financial-comparison-card";
import { useMonitoring } from "./monitoring-provider";

const formatDate = (value: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(value));

export function MonitoringDetailView({ id }: { id: string }) {
  const { getItem, loading, error } = useMonitoring();
  const item = getItem(id);
  if (loading) return <div className="h-96 animate-pulse rounded-xl bg-muted" aria-label="Memuat detail monitoring" />;
  if (error) return <State title="Detail gagal dimuat" description={error} />;
  if (!item) return <State title="Monitoring item tidak ditemukan" description="Item tidak tersedia atau berada di luar Organization Scope Anda." />;
  const deviation = item.target === null ? null : item.actual - item.target;
  const actions = getAllowedActions(item);
  const editable = actions.includes("SUBMIT") || actions.includes("RESUBMIT");
  const completeness = getCompleteness(item);

  return <div className="space-y-6">
    <Link href="/monitoring" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={18} /> Kembali ke Monitoring Saya</Link>
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start"><div className="max-w-3xl"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">{item.code}</span><StatusBadge status={item.status} /><span className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-semibold">Periode {item.periodState === "OPEN" ? "Open" : "Closed"}</span></div><h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{item.activity}</h1><p className="mt-2 text-sm text-muted-foreground">{item.program} · {item.period} {item.fiscalYear}</p></div>{editable && <Link href={`/monitoring/${item.id}/realisasi`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"><PencilSimple size={18} /> {item.status === "REVISION_REQUESTED" ? "Perbaiki laporan" : "Isi realisasi"}</Link>}</div>

    {item.periodState === "CLOSED" && <Banner tone="neutral" title="Periode telah ditutup" text="Seluruh mutation pelaporan ditolak. Data tetap tersedia dalam mode read-only." />}
    {!item.targetAvailable && <Banner tone="danger" title="Target baseline tidak ditemukan" text="Laporan tidak dapat disubmit sampai Pimpinan menyiapkan target pada Tahun, Periode, dimension, dan tipe nilai yang sesuai." />}
    {item.status === "VERIFIED" && <Banner tone="success" title="Data resmi dan read-only" text={`Diverifikasi oleh ${item.verifiedBy ?? "Pimpinan"}${item.verifiedAt ? ` pada ${formatDate(item.verifiedAt)}` : ""}.`} />}
    {item.status === "REVISION_REQUESTED" && <Banner tone="danger" title="Perbaikan diperlukan" text={item.revisionReason ?? "Baca catatan Pimpinan sebelum mengirim ulang."} />}
    {["SUBMITTED", "IN_REVIEW", "RESUBMITTED"].includes(item.status) && <Banner tone="info" title="Laporan sedang diproses" text="Satker tidak dapat mengubah realisasi sampai Pimpinan meminta revisi." />}

    <section aria-label="Ringkasan capaian" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric icon={<Target size={20} />} label="Target kumulatif" value={item.target === null ? "N/A" : `${item.target}%`} helper={item.targetAvailable ? item.indicator : "Target belum tersedia"} /><Metric icon={<CheckCircle size={20} />} label="Aktual kumulatif" value={`${item.actual}%`} helper={`Periodik ${item.periodicActual}%`} /><Metric icon={<WarningCircle size={20} />} label="Deviasi" value={deviation === null ? "N/A" : `${deviation > 0 ? "+" : ""}${deviation} pp`} helper={deviation === null ? "Tidak dapat dihitung" : "Actual − Target"} danger={deviation !== null && deviation < 0} /><Metric icon={<FileText size={20} />} label="Kelengkapan" value={completeness === null ? "N/A" : `${completeness}%`} helper={`${item.evidences.filter((file) => file.status === "UPLOADED").length} bukti dukung`} /></section>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,.7fr)]"><div className="min-w-0 space-y-6"><section className="surface-card p-5 sm:p-6"><h2 className="text-base font-semibold">Detail indikator</h2><dl className="mt-5 grid gap-5 sm:grid-cols-2"><Detail label="Organization" value={item.organization} /><Detail label="Program" value={item.program} /><Detail label="Kegiatan" value={item.activity} /><Detail label="Indikator" value={item.indicator} /><Detail label="Satuan" value={item.unit} /><Detail label="Periode" value={`${item.period} ${item.fiscalYear}`} /></dl></section><section className="surface-card p-5 sm:p-6"><h2 className="text-base font-semibold">Narasi pelaksanaan</h2><dl className="mt-5 space-y-5"><Detail label="Capaian" value={item.narrative || "Belum diisi"} /><Detail label="Penyebab deviasi" value={item.cause || "Tidak ada/belum diisi"} /><Detail label="Tindak lanjut" value={item.followUp || "Tidak ada/belum diisi"} /></dl></section><section className="surface-card p-5 sm:p-6"><h2 className="text-base font-semibold">Bukti dukung</h2>{item.evidences.length ? <ul className="mt-4 divide-y divide-border">{item.evidences.map((file) => <li key={file.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB · {file.status === "UPLOADED" ? "Berhasil diunggah" : "Gagal diunggah"}</p></div><FileText size={20} className={file.status === "UPLOADED" ? "text-success" : "text-destructive"} /></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">Belum ada bukti dukung.</p>}</section></div>
      <aside className="min-w-0 space-y-6"><FinancialComparisonCard budget={item.budget} budgetVersion={item.budgetVersion} budgetRealization={item.budgetRealization} financialTarget={item.financialTarget} headingId="satker-financial-title" /><section className="surface-card p-5"><h2 className="font-semibold">Riwayat workflow</h2><ol className="mt-4 space-y-4">{item.history.toReversed().map((entry) => <li key={entry.id} className="border-l-2 border-blue-200 pl-4"><p className="text-sm font-semibold">{entry.action.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-muted-foreground">{entry.actor} · {formatDate(entry.occurredAt)}</p>{entry.reason && <p className="mt-1 text-xs text-muted-foreground">{entry.reason}</p>}</li>)}</ol></section></aside></div>
  </div>;
}

function State({ title, description }: { title: string; description: string }) { return <div className="surface-card p-10 text-center"><WarningCircle size={30} className="mx-auto text-warning" /><h1 className="mt-3 text-lg font-bold">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{description}</p><Link href="/monitoring" className="mt-5 inline-flex text-sm font-semibold text-primary hover:underline">Kembali ke daftar</Link></div>; }
function Banner({ tone, title, text }: { tone: "success" | "danger" | "info" | "neutral"; title: string; text: string }) { const style = { success: "border-emerald-200 bg-emerald-50 text-emerald-800", danger: "border-red-200 bg-red-50 text-red-800", info: "border-blue-200 bg-blue-50 text-blue-900", neutral: "border-slate-300 bg-slate-100 text-slate-800" }[tone]; return <div className={`flex gap-3 rounded-xl border p-4 ${style}`}><WarningCircle size={22} className="shrink-0" /><div><p className="font-semibold">{title}</p><p className="mt-1 text-sm">{text}</p></div></div>; }
function Metric({ icon, label, value, helper, danger = false }: { icon: ReactNode; label: string; value: string; helper: string; danger?: boolean }) { return <div className="surface-card p-4"><div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-xs font-medium">{label}</span></div><p className={`mt-3 text-2xl font-bold tabular-nums ${danger ? "text-destructive" : "text-foreground"}`}>{value}</p><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{helper}</p></div>; }
function Detail({ label, value }: { label: string; value: string }) { return <div><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium leading-6">{value}</dd></div>; }
