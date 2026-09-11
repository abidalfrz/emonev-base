"use client";

import { ArrowRight, CheckCircle, Funnel, TrendDown, TrendUp, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import type { DashboardData, KpiMetric } from "@/features/dashboard/types";
import { cn } from "@/lib/cn";

const tones: Record<KpiMetric["tone"], string> = { primary: "bg-primary-soft text-primary", success: "bg-green-50 text-success", warning: "bg-amber-50 text-warning", danger: "bg-red-50 text-destructive" };

export function DashboardPreview({ data }: { data: DashboardData }) {
  const [period, setPeriod] = useState("Triwulan II");
  return <div>
    <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end"><div><p className="text-xs font-semibold uppercase tracking-[.12em] text-primary">{data.eyebrow}</p><h1 className="mt-1 text-2xl font-bold tracking-tight md:text-[28px]">{data.title}</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">{data.description}</p></div><Link href="/monitoring?actionable=1#monitoring-list-title" className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">{data.primaryAction}<ArrowRight size={18} /></Link></header>
    <section aria-label="Filter dashboard" className="surface-card mt-6 flex flex-wrap items-end gap-3 p-4"><label className="min-w-44 flex-1 xl:max-w-56"><span className="mb-1.5 block text-xs font-medium text-muted-foreground">Tahun anggaran</span><select className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm" defaultValue="2026"><option>2026</option></select></label><label className="min-w-44 flex-1 xl:max-w-56"><span className="mb-1.5 block text-xs font-medium text-muted-foreground">Periode</span><select value={period} onChange={(event) => setPeriod(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"><option>Triwulan I</option><option>Triwulan II</option></select></label><span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-muted-foreground"><Funnel size={18} />Dinas Kesehatan</span></section>
    <section aria-label="Indikator utama" className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{data.metrics.map((metric) => <article key={metric.label} className="surface-card p-5"><div className="flex justify-between gap-4"><div><p className="text-xs font-medium text-muted-foreground">{metric.label}</p><p className="tabular-nums mt-2 text-[28px] font-bold leading-none">{metric.value}</p></div><span className={cn("grid size-9 place-items-center rounded-lg", tones[metric.tone])}>{metric.tone === "success" ? <CheckCircle size={20} /> : metric.tone === "warning" ? <TrendDown size={20} /> : metric.tone === "danger" ? <WarningCircle size={20} /> : <TrendUp size={20} />}</span></div><p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">{metric.helper}{metric.trend ? ` · ${metric.trend}` : ""}</p></article>)}</section>
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.45fr_.55fr]"><section className="surface-card p-5"><div><h2 className="font-semibold">Tren target dan realisasi</h2><p className="mt-1 text-xs text-muted-foreground">Kumulatif Januari–Juni 2026 · Ringkasan seluruh monitoring item Dinas Kesehatan</p></div><div className="mt-6 flex h-48 items-end gap-3 border-b border-l border-border px-4" aria-label={data.trendSummary}>{data.trend.map((point) => <div key={point.label} className="flex flex-1 items-end justify-center gap-1" title={`${point.label}: target ${point.target}%, realisasi ${point.actual}%`}><span className="w-2 rounded-t bg-slate-300" style={{height:`${point.target * 2}px`}} /><span className="w-2 rounded-t bg-primary" style={{height:`${point.actual * 2}px`}} /></div>)}</div><div className="mt-2 grid grid-cols-6 text-center text-[11px] text-muted-foreground">{data.trend.map((point) => <span key={point.label}>{point.label}</span>)}</div><p className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"><strong className="text-foreground">Ringkasan:</strong> {data.trendSummary}</p></section><aside className="surface-card p-5"><h2 className="font-semibold">Perlu perhatian</h2><p className="mt-1 text-xs text-muted-foreground">Prioritas periode berjalan</p><ul className="mt-5 space-y-4 text-sm"><li className="flex justify-between"><span>Draft belum lengkap</span><strong>3</strong></li><li className="flex justify-between"><span>Revisi diminta</span><strong>2</strong></li><li className="flex justify-between"><span>Deviasi tinggi</span><strong>2</strong></li></ul><Link href="/monitoring?actionable=1#monitoring-list-title" className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border font-semibold hover:bg-muted">Lihat prioritas</Link></aside></div>
    <section className="surface-card mt-5 overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border p-5">
        <div>
          <h2 className="font-semibold">{data.queueTitle}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Data sintetis untuk validasi frontend</p>
        </div>
        <Link
          href="/monitoring"
          className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary-soft"
        >
          Lihat semua
        </Link>
      </div>

      <div className="divide-y divide-border lg:hidden">
        {data.rows.map((row) => (
          <article key={row.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  href={`/monitoring/${row.id}`}
                  className="inline-flex min-h-11 items-center font-semibold hover:text-primary"
                >
                  {row.activity}
                </Link>
                <p className="text-xs text-muted-foreground">{row.id}</p>
              </div>
              <StatusBadge status={row.status} />
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3 rounded-lg bg-muted p-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Target</dt>
                <dd className="mt-1 font-semibold tabular-nums">{row.target}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Realisasi</dt>
                <dd className="mt-1 font-semibold tabular-nums">{row.actual}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Kelengkapan</dt>
                <dd className="mt-1 font-semibold tabular-nums">{row.completeness}%</dd>
              </div>
            </dl>
            <Link
              href={`/monitoring/${row.id}`}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border font-semibold text-primary hover:bg-primary-soft"
            >
              Lihat detail
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </article>
        ))}
      </div>

      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="bg-muted text-[11px] uppercase tracking-wide text-muted-foreground">
              <th className="px-5 py-3">Kegiatan</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Realisasi</th>
              <th className="px-4 py-3">Kelengkapan</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.rows.map((row) => (
              <tr key={row.id}>
                <td className="px-5 py-4">
                  <Link href={`/monitoring/${row.id}`} className="inline-flex min-h-11 items-center font-semibold hover:text-primary">
                    {row.activity}
                  </Link>
                  <p className="mt-1 text-xs text-muted-foreground">{row.id}</p>
                </td>
                <td className="px-4 py-4">{row.target}</td>
                <td className="px-4 py-4">{row.actual}</td>
                <td className="px-4 py-4">{row.completeness}%</td>
                <td className="px-4 py-4"><StatusBadge status={row.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  </div>;
}
