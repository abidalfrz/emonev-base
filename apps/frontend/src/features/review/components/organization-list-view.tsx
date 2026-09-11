"use client";

import { ArrowRight, Buildings } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo } from "react";

import { formatPercentage, formatRupiah } from "@/lib/format/id";
import { buildPimpinanDashboard } from "../domain/dashboard";
import { buildOrganizationDetailHref } from "../domain/organization-navigation";
import { useReview } from "./review-provider";

export function OrganizationListView() {
  const { items, loading } = useReview();
  const organizations = useMemo(() => buildPimpinanDashboard(items).organizations, [items]);
  if (loading) return <div role="status" className="surface-card p-8 text-muted-foreground">Memuat Organization…</div>;
  return <div><div className="mb-6"><div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><Link href="/pimpinan">Dashboard Pimpinan</Link><span aria-hidden="true">/</span><span className="text-foreground">Monitoring OPD</span></div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Drill-down organization</p><h1 className="mt-1 text-2xl font-bold">Monitoring seluruh OPD</h1><p className="mt-1 text-sm text-muted-foreground">Pilih Organization untuk melihat Program/Kegiatan dan Monitoring Item di bawahnya.</p></div><div className="grid gap-4 md:grid-cols-2">{organizations.map((entry) => <article key={entry.id} className="surface-card p-5"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><Buildings size={21} aria-hidden="true" /></span><div className="min-w-0"><h2 className="font-semibold">{entry.name}</h2><p className="mt-1 text-xs text-muted-foreground">{entry.itemCount} monitoring item · {entry.pendingReview} pending review</p></div></div><dl className="mt-5 grid grid-cols-3 gap-3"><div><dt className="text-xs text-muted-foreground">Kinerja</dt><dd className="tabular-nums mt-1 font-bold">{formatPercentage(entry.performanceProgress)}</dd></div><div><dt className="text-xs text-muted-foreground">Kelengkapan</dt><dd className="tabular-nums mt-1 font-bold">{formatPercentage(entry.completeness)}</dd></div><div><dt className="text-xs text-muted-foreground">Pagu</dt><dd className="tabular-nums mt-1 truncate font-bold" title={formatRupiah(entry.budget)}>{formatRupiah(entry.budget).replace("Rp", "Rp ")}</dd></div></dl><Link href={buildOrganizationDetailHref(entry.id, "organizations")} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary hover:bg-primary-soft px-3">Buka drill-down <ArrowRight size={16} aria-hidden="true" /></Link></article>)}</div></div>;
}
