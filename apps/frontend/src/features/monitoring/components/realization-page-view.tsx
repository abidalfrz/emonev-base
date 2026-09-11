"use client";

import { ArrowLeft, LockKey, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";

import { StatusBadge } from "@/components/ui/status-badge";
import { getAllowedActions } from "../domain/policy";
import { useMonitoring } from "./monitoring-provider";
import { RealizationForm } from "./realization-form";

export function RealizationPageView({ id }: { id: string }) {
  const { getItem, loading, error } = useMonitoring();
  const item = getItem(id);
  if (loading) return <div className="h-96 animate-pulse rounded-xl bg-muted" aria-label="Memuat form realisasi" />;
  if (error || !item) return <div className="surface-card p-10 text-center"><WarningCircle size={30} className="mx-auto text-warning" /><h1 className="mt-3 text-lg font-bold">Form tidak dapat dibuka</h1><p className="mt-2 text-sm text-muted-foreground">{error ?? "Monitoring item tidak ditemukan atau di luar scope."}</p><Link href="/monitoring" className="mt-5 inline-flex text-sm font-semibold text-primary">Kembali ke daftar</Link></div>;
  const actions = getAllowedActions(item);
  const editable = actions.includes("SUBMIT") || actions.includes("RESUBMIT");
  return <div className="space-y-6"><Link href="/monitoring?actionable=1#monitoring-list-title" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={18} /> Kembali ke Monitoring Saya</Link><div><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">{item.code}</span><StatusBadge status={item.status} /></div><h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{item.status === "REVISION_REQUESTED" ? "Perbaiki laporan realisasi" : "Isi laporan realisasi"}</h1><p className="mt-2 max-w-3xl text-sm text-muted-foreground">{item.activity} · {item.period} {item.fiscalYear}</p></div>{editable ? <RealizationForm item={item} /> : <div className="surface-card p-8 text-center"><LockKey size={30} className="mx-auto text-muted-foreground" /><p className="mt-3 font-semibold">Data dalam mode read-only</p><p className="mt-1 text-sm text-muted-foreground">{item.periodState === "CLOSED" ? "Periode telah ditutup sehingga seluruh mutation pelaporan ditolak." : "Satker hanya dapat mengedit status Draft atau Revision Requested."}</p><Link href={`/monitoring/${item.id}`} className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline">Lihat detail item</Link></div>}</div>;
}
