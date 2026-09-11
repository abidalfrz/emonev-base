"use client";

import { ArrowRight, CheckCircle, ClockCountdown, CurrencyCircleDollar, Funnel, ListChecks, TrendUp, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { formatPercentage, formatRupiah } from "@/lib/format/id";
import { cn } from "@/lib/cn";
import { buildPimpinanDashboard } from "../domain/dashboard";
import { buildOrganizationDetailHref } from "../domain/organization-navigation";
import { isInPimpinanScope } from "../domain/policy";
import { useReview } from "./review-provider";

export function PimpinanDashboardView({ scenario }: { scenario?: string }) {
  const { items, loading, error, reset } = useReview();
  const organizations = useMemo(() => buildPimpinanDashboard(items).organizations, [items]);
  const [organizationId, setOrganizationId] = useState("");
  const visibleItems = items.filter((item) => isInPimpinanScope(item) && (!organizationId || item.organizationId === organizationId));
  const summary = useMemo(() => buildPimpinanDashboard(visibleItems), [visibleItems]);
  if (loading) return <div role="status" className="surface-card p-8 text-sm text-muted-foreground">Memuat dashboard Pimpinan…</div>;
  if (error || scenario === "error") return <div role="alert" className="surface-card border-red-200 p-6"><h1 className="text-lg font-semibold">Dashboard gagal dimuat</h1><p className="mt-1 text-sm text-muted-foreground">{error ?? "Mock API mengembalikan gangguan sementara."}</p><button type="button" onClick={() => void reset()} className="mt-4 min-h-11 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover">Coba lagi</button></div>;

  const kpis = [
    { label: "Total pagu", value: formatRupiah(summary.totalBudget), helper: "Akumulasi pagu aktif seluruh OPD", icon: CurrencyCircleDollar, tone: "text-primary bg-primary-soft" },
    { label: "Realisasi keuangan", value: formatPercentage(summary.financialProgress), helper: "Terhadap total pagu", icon: TrendUp, tone: "text-accent bg-teal-50" },
    { label: "Capaian kinerja", value: formatPercentage(summary.performanceProgress), helper: "Indeks terhadap target, dinormalisasi arah indikator dan tertimbang pagu", icon: CheckCircle, tone: "text-success bg-green-50" },
    { label: "Kelengkapan", value: formatPercentage(summary.completeness), helper: `${summary.officialCount} item resmi`, icon: ListChecks, tone: "text-primary bg-primary-soft" },
    { label: "Terlambat", value: String(summary.lateCount), helper: "Melewati tenggat dan belum Verified", icon: ClockCountdown, tone: "text-warning bg-amber-50" },
    { label: "Severity kritis", value: String(summary.criticalCount), helper: "Perlu perhatian Pimpinan", icon: WarningCircle, tone: "text-destructive bg-red-50" },
  ];
  const maxPerformance = Math.max(110, ...summary.organizations.map((entry) => entry.performanceProgress));

  return <div>
    <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end"><div><div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><Link href="/">Beranda</Link><span aria-hidden="true">/</span><span className="text-foreground">Dashboard Pimpinan</span></div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Executive monitoring</p><h1 className="mt-1 text-2xl font-bold tracking-tight md:text-[28px]">Kinerja lintas OPD</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Pantau kinerja, anggaran, kelengkapan, keterlambatan, dan deviasi dalam Organization Scope Anda.</p></div><Link href="/pimpinan/review" className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">Buka antrean review <ArrowRight size={18} aria-hidden="true" /></Link></div>

    <section aria-label="Filter dashboard" className="surface-card mt-6 flex flex-wrap items-end gap-3 p-4">
      <label className="min-w-52 flex-1 xl:max-w-xs"><span className="mb-1.5 block text-xs font-medium text-muted-foreground">Organization</span><select value={organizationId} onChange={(event) => setOrganizationId(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="">Seluruh OPD dalam scope</option>{organizations.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      <label className="min-w-44 flex-1 xl:max-w-56"><span className="mb-1.5 block text-xs font-medium text-muted-foreground">Tahun</span><select className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm" defaultValue="2026"><option>2026</option></select></label>
      <label className="min-w-44 flex-1 xl:max-w-56"><span className="mb-1.5 block text-xs font-medium text-muted-foreground">Periode</span><select className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm" defaultValue="Triwulan II"><option>Triwulan II</option></select></label>
      <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-muted-foreground"><Funnel size={18} aria-hidden="true" />Filter aktif</span>
    </section>

    <section aria-labelledby="kpi-pimpinan" className="mt-5"><h2 id="kpi-pimpinan" className="sr-only">Indikator utama Pimpinan</h2><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{kpis.map((kpi) => { const Icon = kpi.icon; return <article key={kpi.label} className="surface-card p-5"><div className="flex justify-between gap-4"><div><p className="text-xs font-medium text-muted-foreground">{kpi.label}</p><p className="tabular-nums mt-2 text-2xl font-bold">{kpi.value}</p></div><span className={cn("grid size-10 place-items-center rounded-lg", kpi.tone)}><Icon size={21} aria-hidden="true" /></span></div><p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">{kpi.helper}</p></article>; })}</div></section>

    <section className="surface-card mt-5 p-5" aria-labelledby="comparison-title"><div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start"><div><h2 id="comparison-title" className="text-base font-semibold">Perbandingan capaian kinerja OPD</h2><p id="comparison-description" className="mt-1 text-xs text-muted-foreground">Capaian tertimbang pagu. Pilih bar atau nama OPD untuk drill-down.</p></div><span className="text-xs font-medium text-muted-foreground">Unit: persen</span></div>
      <div className="mt-5 space-y-4" role="list" aria-describedby="comparison-description">{summary.organizations.map((entry) => <div key={entry.id} role="listitem" className="grid gap-2 sm:grid-cols-[220px_minmax(0,1fr)_64px] sm:items-center"><Link href={buildOrganizationDetailHref(entry.id, "dashboard")} className="inline-flex min-h-11 items-center truncate text-sm font-semibold text-foreground hover:text-primary">{entry.name}</Link><Link href={buildOrganizationDetailHref(entry.id, "dashboard")} aria-label={`${entry.name}, indeks capaian kinerja ${formatPercentage(entry.performanceProgress)}`} className="group relative block min-h-11 rounded-md bg-muted focus-visible:outline-offset-2"><span className="absolute inset-y-0 left-0 rounded-md bg-primary transition-colors group-hover:bg-primary-hover" style={{ width: `${Math.min(100, entry.performanceProgress / maxPerformance * 100)}%` }} /><span className="absolute inset-y-0 border-l-2 border-dashed border-slate-500" style={{ left: `${Math.min(100, 100 / maxPerformance * 100)}%` }} aria-hidden="true" /></Link><span className="tabular-nums text-right text-sm font-semibold">{formatPercentage(entry.performanceProgress)}</span></div>)}</div>
      <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"><span className="font-semibold text-foreground">Ringkasan:</span> {summary.organizations[0]?.name ?? "Belum ada OPD"} memiliki jumlah deviasi utama terbanyak. Garis putus-putus menandai indeks target 100%.</p>
    </section>

    <section id="official" className="surface-card mt-5 overflow-hidden" aria-labelledby="organization-table-title">
      <div className="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-center">
        <div>
          <h2 id="organization-table-title" className="text-base font-semibold">Drill-down Organization</h2>
          <p className="mt-1 text-xs text-muted-foreground">Institution → Organization → Program/Kegiatan → Monitoring Item</p>
        </div>
        <Link href="/pimpinan/review" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary-soft">
          {summary.pendingReview} menunggu review
        </Link>
      </div>

      <div className="divide-y divide-border lg:hidden">
        {summary.organizations.map((entry) => (
          <article key={entry.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold">{entry.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{entry.itemCount} monitoring item</p>
              </div>
              <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
                {entry.pendingReview} pending
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3 rounded-lg bg-muted p-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Kinerja</dt>
                <dd className="mt-1 font-semibold tabular-nums">{formatPercentage(entry.performanceProgress)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Keuangan</dt>
                <dd className="mt-1 font-semibold tabular-nums">{formatPercentage(entry.financialProgress)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Kelengkapan</dt>
                <dd className="mt-1 font-semibold tabular-nums">{formatPercentage(entry.completeness)}</dd>
              </div>
            </dl>
            <Link
              href={buildOrganizationDetailHref(entry.id, "dashboard")}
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
              <th className="px-5 py-3">Organization</th>
              <th className="px-4 py-3">Kinerja</th>
              <th className="px-4 py-3">Keuangan</th>
              <th className="px-4 py-3">Kelengkapan</th>
              <th className="px-4 py-3">Pending</th>
              <th className="px-4 py-3"><span className="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {summary.organizations.map((entry) => (
              <tr key={entry.id} className="hover:bg-slate-50">
                <td className="px-5 py-4">
                  <Link href={buildOrganizationDetailHref(entry.id, "dashboard")} className="inline-flex min-h-11 items-center font-semibold hover:text-primary">
                    {entry.name}
                  </Link>
                  <p className="mt-1 text-xs text-muted-foreground">{entry.itemCount} monitoring item</p>
                </td>
                <td className="tabular-nums px-4 py-4 text-sm">{formatPercentage(entry.performanceProgress)}</td>
                <td className="tabular-nums px-4 py-4 text-sm">{formatPercentage(entry.financialProgress)}</td>
                <td className="tabular-nums px-4 py-4 text-sm">{formatPercentage(entry.completeness)}</td>
                <td className="tabular-nums px-4 py-4 text-sm font-semibold">{entry.pendingReview}</td>
                <td className="px-4 py-4 text-right">
                  <Link href={buildOrganizationDetailHref(entry.id, "dashboard")} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary-soft">
                    Lihat detail
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  </div>;
}
