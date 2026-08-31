"use client";

import { ArrowCounterClockwise, ArrowRight, Funnel, Plus, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { getCompleteness } from "../domain/policy";
import type { Severity, SubmissionStatus } from "../domain/types";
import { useMonitoring } from "./monitoring-provider";
import { submissionStatuses, submissionStatusLabels } from "@/features/workflow/domain";

const severityLabel: Record<Severity, string> = { ON_TRACK: "On Track", WARNING: "Warning", CRITICAL: "Critical" };
const severityClass: Record<Severity, string> = { ON_TRACK: "border-emerald-200 bg-emerald-50 text-emerald-700", WARNING: "border-amber-200 bg-amber-50 text-amber-700", CRITICAL: "border-red-200 bg-red-50 text-red-700" };

export function MonitoringListView({ query = "", status = "", fiscalYear = "2026", periodId = "", scenario = "" }: { query?: string; status?: string; fiscalYear?: string; periodId?: string; scenario?: string }) {
  const { items, loading, error, reset } = useMonitoring();
  const validStatus = submissionStatuses.includes(status as SubmissionStatus) ? status as SubmissionStatus : "";
  const filtered = useMemo(() => items.filter((item) => {
    const normalized = query.trim().toLocaleLowerCase("id-ID");
    return (!normalized || [item.code, item.program, item.activity, item.indicator].some((value) => value.toLocaleLowerCase("id-ID").includes(normalized)))
      && (!validStatus || item.status === validStatus)
      && (!fiscalYear || item.fiscalYear === Number(fiscalYear))
      && (!periodId || item.periodId === periodId);
  }), [fiscalYear, items, periodId, query, validStatus]);
  const actionCount = items.filter((item) => ["DRAFT", "REVISION_REQUESTED"].includes(item.status) && item.periodState === "OPEN").length;
  const reviewCount = items.filter((item) => ["SUBMITTED", "IN_REVIEW", "RESUBMITTED"].includes(item.status)).length;
  const periods = Array.from(new Map(items.map((item) => [item.periodId, item.period])).entries());

  if (scenario === "error") return <div className="surface-card"><ErrorState message="Simulasi error envelope API: layanan monitoring sementara tidak tersedia." /></div>;
  if (scenario === "empty") return <div className="surface-card"><EmptyState filtered={false} /></div>;

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Ruang kerja Satker</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Monitoring Saya</h1><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Pantau target, aktual, deviasi, isi realisasi, dan tindak lanjuti laporan dalam scope Dinas Kesehatan.</p></div><Link href={`/monitoring/${items.find((item) => item.code === "MON-2026-052")?.id ?? "MON-2026-052"}/realisasi`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"><Plus size={18} weight="bold" /> Isi realisasi</Link></div>

    <section aria-label="Ringkasan monitoring" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["Total item", items.length, "Scope Dinas Kesehatan"], ["Perlu tindakan", actionCount, "Draft atau revisi · periode Open"], ["Dalam proses", reviewCount, "Dikirim atau direview"], ["Verified", items.filter((item) => item.status === "VERIFIED").length, "Dapat menjadi data resmi"]].map(([label, value, helper]) => <div key={label} className="surface-card p-4"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value}</p><p className="mt-1 text-xs text-muted-foreground">{helper}</p></div>)}</section>

    <section className="surface-card overflow-hidden" aria-labelledby="monitoring-list-title">
      <div className="border-b border-border p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="monitoring-list-title" className="text-base font-semibold text-foreground">Daftar monitoring item</h2><p className="mt-1 text-xs text-muted-foreground">{filtered.length} dari {items.length} item ditampilkan.</p></div><button type="button" onClick={() => void reset()} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-muted-foreground hover:bg-muted"><ArrowCounterClockwise size={16} /> Reset data preview</button></div>
        <form action="/monitoring" className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_160px_190px_220px_auto]">
          <label><span className="sr-only">Cari monitoring item</span><input name="q" defaultValue={query} placeholder="Cari ID, kegiatan, atau indikator" className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm" /></label>
          <label><span className="sr-only">Tahun anggaran</span><select name="fiscalYear" defaultValue={fiscalYear} className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="2026">Tahun 2026</option></select></label>
          <label><span className="sr-only">Periode</span><select name="periodId" defaultValue={periodId} className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="">Semua periode</option>{periods.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label><span className="sr-only">Status</span><select name="status" defaultValue={validStatus} className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="">Semua status</option>{submissionStatuses.map((value) => <option key={value} value={value}>{submissionStatusLabels[value]}</option>)}</select></label>
          <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted"><Funnel size={18} /> Terapkan</button>
        </form>
        {(query || validStatus || periodId) && <div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><span className="text-muted-foreground">Filter aktif:</span>{query && <span className="rounded-full bg-muted px-2.5 py-1">Pencarian: {query}</span>}{validStatus && <span className="rounded-full bg-muted px-2.5 py-1">{submissionStatusLabels[validStatus]}</span>}{periodId && <span className="rounded-full bg-muted px-2.5 py-1">{periods.find(([id]) => id === periodId)?.[1]}</span>}<Link href="/monitoring" className="font-semibold text-primary hover:underline">Hapus semua</Link></div>}
      </div>

      {loading ? <ListSkeleton /> : error ? <ErrorState message={error} /> : filtered.length === 0 ? <EmptyState filtered={Boolean(query || validStatus || periodId)} /> : <><div className="divide-y divide-border md:hidden">{filtered.map((item) => <Link key={item.id} href={`/monitoring/${item.id}`} className="block p-4 hover:bg-slate-50"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-foreground">{item.activity}</p><p className="mt-1 text-xs text-muted-foreground">{item.code} · {item.period}</p></div><ArrowRight size={18} className="shrink-0 text-muted-foreground" /></div><div className="mt-3 flex flex-wrap gap-2"><StatusBadge status={item.status} /><SeverityBadge severity={item.severity} />{item.periodState === "CLOSED" && <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">Periode Closed</span>}</div><p className="mt-3 text-xs text-muted-foreground">Target/Aktual: <strong className="text-foreground">{item.target ?? "N/A"}% / {item.actual}%</strong> · Kelengkapan {getCompleteness(item) ?? "N/A"}%</p></Link>)}</div><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[980px] border-collapse text-left"><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3">Monitoring item</th><th className="px-4 py-3">Target / aktual</th><th className="px-4 py-3">Kelengkapan</th><th className="px-4 py-3">Severity</th><th className="px-4 py-3">Status</th><th className="px-5 py-3"><span className="sr-only">Aksi</span></th></tr></thead><tbody className="divide-y divide-border">{filtered.map((item) => { const completeness = getCompleteness(item); return <tr key={item.id} className="group hover:bg-slate-50/80"><td className="max-w-md px-5 py-4"><Link href={`/monitoring/${item.id}`} className="block font-semibold text-foreground group-hover:text-primary">{item.activity}</Link><p className="mt-1 text-xs text-muted-foreground">{item.code} · {item.period}{item.periodState === "CLOSED" ? " · Closed" : ""}</p></td><td className="px-4 py-4 text-sm tabular-nums"><strong>{item.target ?? "N/A"}{item.target !== null && "%"}</strong><span className="mx-1 text-slate-300">/</span>{item.actual}%</td><td className="px-4 py-4 text-xs font-semibold tabular-nums">{completeness === null ? "N/A" : `${completeness}%`}</td><td className="px-4 py-4"><SeverityBadge severity={item.severity} /></td><td className="px-4 py-4"><StatusBadge status={item.status} /></td><td className="px-5 py-4"><Link href={`/monitoring/${item.id}`} aria-label={`Buka ${item.code}`} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-primary"><ArrowRight size={18} /></Link></td></tr>; })}</tbody></table></div></>}
    </section>
  </div>;
}

function SeverityBadge({ severity }: { severity: Severity }) { return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${severityClass[severity]}`}>{severityLabel[severity]}</span>; }
function ListSkeleton() { return <div aria-busy="true" className="space-y-3 p-5"><span className="sr-only">Memuat daftar monitoring</span>{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-16 animate-pulse rounded-lg bg-muted" />)}</div>; }
function ErrorState({ message }: { message: string }) { return <div className="px-5 py-14 text-center"><WarningCircle size={30} className="mx-auto text-destructive" /><p className="mt-3 font-semibold">Data gagal dimuat</p><p className="mt-1 text-sm text-muted-foreground">{message}</p></div>; }
function EmptyState({ filtered }: { filtered: boolean }) { return <div className="px-5 py-14 text-center"><p className="font-semibold">{filtered ? "Tidak ada hasil filter" : "Belum ada monitoring item"}</p><p className="mt-1 text-sm text-muted-foreground">{filtered ? "Ubah atau hapus filter untuk melihat item lain." : "Item akan tampil setelah Admin menyiapkan baseline."}</p>{filtered && <Link href="/monitoring" className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline">Hapus filter</Link>}</div>; }
