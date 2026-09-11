"use client";

import { ArrowLeft, ArrowRight, FolderOpen, LockKey } from "@phosphor-icons/react";
import Link from "next/link";

import { SeverityBadge } from "@/components/ui/severity-badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatPercentage, formatRupiah } from "@/lib/format/id";
import { cn } from "@/lib/cn";
import {
  getOrganizationReturnLink,
  type OrganizationNavigationOrigin,
} from "../domain/organization-navigation";
import { getDeviation, isInPimpinanScope } from "../domain/policy";
import { useReview } from "./review-provider";

export function OrganizationDetailView({
  id,
  origin,
}: {
  id: string;
  origin: OrganizationNavigationOrigin;
}) {
  const { items, loading } = useReview();
  const returnLink = getOrganizationReturnLink(origin);
  if (loading) return <div role="status" className="surface-card p-8 text-muted-foreground">Memuat detail Organization…</div>;
  const scoped = items.filter(isInPimpinanScope);
  const organizationItems = scoped.filter((item) => item.organizationId === id);
  if (!organizationItems.length) return <section className="surface-card p-8 text-center"><span className="mx-auto grid size-12 place-items-center rounded-xl bg-red-50 text-destructive"><LockKey size={25} aria-hidden="true" /></span><h1 className="mt-4 text-xl font-bold">Organization tidak ditemukan dalam scope</h1><p className="mt-2 text-sm text-muted-foreground">Resource tidak tersedia atau berada di luar effective Organization Scope Pimpinan.</p><Link href={returnLink.href} className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-border px-4 font-semibold hover:bg-muted">{returnLink.label}</Link></section>;
  const organization = organizationItems[0].organization;
  const programs = [...new Set(organizationItems.map((item) => item.program))];
  const budget = organizationItems.reduce((total, item) => total + item.budget, 0);
  const realization = organizationItems.reduce((total, item) => total + item.budgetRealization, 0);
  return <div><Link href={returnLink.href} className="inline-flex min-h-11 items-center gap-2 rounded-lg pr-3 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={18} aria-hidden="true" />{returnLink.label}</Link><div className="mt-3"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Pemerintah Kota Nusantara · Organization</p><h1 className="mt-1 text-2xl font-bold">{organization}</h1><p className="mt-1 text-sm text-muted-foreground">Drill-down Program/Kegiatan dan status Monitoring Item Triwulan II 2026.</p></div><section className="mt-5 grid gap-4 sm:grid-cols-3" aria-label="Ringkasan Organization"><article className="surface-card p-5"><p className="text-xs text-muted-foreground">Total pagu</p><p className="tabular-nums mt-2 text-xl font-bold">{formatRupiah(budget)}</p></article><article className="surface-card p-5"><p className="text-xs text-muted-foreground">Realisasi keuangan</p><p className="tabular-nums mt-2 text-xl font-bold">{formatPercentage(budget ? realization / budget * 100 : 0)}</p></article><article className="surface-card p-5"><p className="text-xs text-muted-foreground">Pending review</p><p className="tabular-nums mt-2 text-xl font-bold">{organizationItems.filter((item) => item.status === "SUBMITTED" || item.status === "RESUBMITTED").length}</p></article></section><div className="mt-5 space-y-4">{programs.map((program) => { const programItems = organizationItems.filter((item) => item.program === program); return <section key={program} className="surface-card overflow-hidden" aria-labelledby={`program-${programItems[0].id}`}><div className="flex items-start gap-3 border-b border-border p-5"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><FolderOpen size={21} aria-hidden="true" /></span><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Program</p><h2 id={`program-${programItems[0].id}`} className="mt-1 font-semibold">{program}</h2></div></div><ul className="divide-y divide-border">{programItems.map((item) => { const deviation = getDeviation(item); return <li key={item.id} className="grid gap-3 p-5 hover:bg-slate-50 xl:grid-cols-[minmax(0,1fr)_140px_190px_170px_auto] xl:items-center"><div><p className="text-xs text-muted-foreground">Kegiatan · {item.code}</p><h3 className="mt-1 font-semibold">{item.activity}</h3><p className="mt-1 text-xs text-muted-foreground">{item.indicator}</p></div><div className="tabular-nums text-sm"><span className="text-xs text-muted-foreground">Target / Actual</span><p className="mt-1 font-semibold">{formatPercentage(item.target)} / {formatPercentage(item.actual)}</p></div><div><span className="text-xs text-muted-foreground">Deviasi</span><div className="mt-1 flex flex-wrap items-center gap-2"><span className={cn("tabular-nums text-sm font-semibold", deviation.favorable === false ? "text-destructive" : "text-success")}>{deviation.value === null ? "N/A" : `${deviation.value > 0 ? "+" : ""}${deviation.value} pp`}</span><SeverityBadge severity={item.severity} /></div></div><div><span className="mb-1 block text-xs text-muted-foreground">Status laporan</span><StatusBadge status={item.status} /></div><Link href={`/pimpinan/review/${item.code}`} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary-soft">Detail <ArrowRight size={16} aria-hidden="true" /></Link></li>; })}</ul></section>; })}</div></div>;
}
