"use client";

import { useMemo, useState } from "react";
import { CheckCircle, DownloadSimple, FilePdf, FileXls, Info, LockKey, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { StatusBadge } from "@/components/ui/status-badge";
import { usePreviewSession } from "@/features/auth/preview-session";
import { useReporting } from "@/features/reporting/components/reporting-provider";
import { canGenerateOfficial, effectiveReportFilter, filterReportRows, officialEligibleRows, reportScope, scopeReportRows } from "@/features/reporting/domain/policy";
import type { ReportFilter, ReportFormat, ReportSourceRow, ReportType } from "@/features/reporting/domain/types";

const types: [ReportType, string][] = [["MONITORING_RECAP", "Rekap monitoring"], ["REALIZATION_BY_ORGANIZATION", "Realisasi per organisasi"], ["TARGET_VS_ACTUAL", "Target vs actual"], ["DEVIATION", "Deviasi"], ["REPORTING_COMPLETENESS", "Kelengkapan laporan"]];
const labels = Object.fromEntries(types) as Record<ReportType, string>;
const emptyRows: ReportSourceRow[] = [];
const roleCopy = {
  SATKER: { eyebrow: "Laporan Satker", title: "Laporan Dinas Kesehatan", description: "Preview dan export rekap operasional hanya untuk Organization Scope Dinas Kesehatan." },
  PIMPINAN: { eyebrow: "Laporan Pimpinan", title: "Laporan Resmi Pemerintah Daerah", description: "Preview lintas OPD dan buat snapshot laporan resmi hanya dari data Verified." },
  ADMIN: { eyebrow: "Laporan Administratif", title: "Pusat Laporan Administrasi", description: "Pantau job laporan dan buat laporan resmi ketika capability administratif aktif." },
};

export default function Page() {
  const { role } = usePreviewSession();
  const activeRole = role ?? "SATKER";
  const { state, loading, error, generate: generateReport } = useReporting();
  const [filter, setFilter] = useState<ReportFilter>({ type: "MONITORING_RECAP", organization: "ALL", period: "Triwulan II 2026" });
  const [official, setOfficial] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const scope = reportScope(activeRole);
  const allowedOfficial = canGenerateOfficial(activeRole);
  const officialMode = allowedOfficial && official;
  const effectiveFilter = effectiveReportFilter(filter, activeRole);
  const rows = useMemo(() => scopeReportRows(state?.rows ?? emptyRows, activeRole), [activeRole, state?.rows]);
  const operationalRows = filterReportRows(rows, effectiveFilter);
  const eligible = officialEligibleRows(rows, effectiveFilter);
  const shown = officialMode ? eligible : operationalRows;
  const jobs = state?.jobs.filter((job) => job.requestedByRole === activeRole) ?? [];
  const organizations = [...new Set(rows.map((row) => row.organization))];
  const copy = roleCopy[activeRole];

  async function generate(format: ReportFormat) {
    setMessage(null);
    try { await generateReport(activeRole, officialMode, format, effectiveFilter); setMessage(`${officialMode ? "Laporan resmi" : "Preview operasional"} ${format} berhasil dibuat.`); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : "Laporan gagal dibuat."); }
  }

  if (loading) return <div className="h-72 animate-pulse rounded-xl bg-muted" aria-busy="true" />;
  return <div className="space-y-6">
    <header><p className="text-xs font-semibold uppercase tracking-[.12em] text-primary">{copy.eyebrow}</p><h1 className="mt-1 flex items-center gap-2 text-2xl font-bold"><SealCheck size={27} className="text-primary" aria-hidden="true" />{copy.title}</h1><p className="mt-2 max-w-3xl text-sm text-muted-foreground">{copy.description}</p></header>
    {(message || error) && <div role="status" className={`flex gap-2 rounded-xl border p-4 text-sm ${(message ?? "").includes("berhasil") ? "border-green-200 bg-green-50 text-success" : "border-red-200 bg-red-50 text-destructive"}`}>{(message ?? "").includes("berhasil") ? <CheckCircle size={20} weight="fill" /> : <WarningCircle size={20} weight="fill" />}{message ?? error}</div>}

    <section className="surface-card p-5"><div className="grid gap-4 md:grid-cols-3"><label className="grid min-w-0 gap-1.5 text-sm font-semibold">Jenis laporan<select value={filter.type} onChange={(event) => setFilter({ ...filter, type: event.target.value as ReportType })} className="min-h-11 rounded-lg border border-border bg-card px-3 font-normal">{types.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>{scope.locked ? <div className="rounded-lg border border-border bg-muted px-3 py-2"><span className="text-xs font-semibold text-muted-foreground">Organization Scope</span><p className="mt-1 flex items-center gap-2 text-sm font-semibold"><LockKey size={17} className="text-primary" />{scope.organizations[0]}</p></div> : <label className="grid min-w-0 gap-1.5 text-sm font-semibold">Organisasi<select value={effectiveFilter.organization} onChange={(event) => setFilter({ ...filter, organization: event.target.value })} className="min-h-11 rounded-lg border border-border bg-card px-3 font-normal"><option value="ALL">Seluruh organisasi</option>{organizations.map((organization) => <option key={organization}>{organization}</option>)}</select></label>}<label className="grid min-w-0 gap-1.5 text-sm font-semibold">Periode<select value={filter.period} onChange={(event) => setFilter({ ...filter, period: event.target.value })} className="min-h-11 rounded-lg border border-border bg-card px-3 font-normal"><option>Triwulan II 2026</option><option>Triwulan I 2026</option></select></label></div>
      {allowedOfficial ? <fieldset className="mt-5"><legend className="text-sm font-semibold">Mode data</legend><div className="mt-2 grid gap-3 sm:grid-cols-2"><label className={`rounded-xl border p-4 ${!officialMode ? "border-primary bg-primary-soft" : "border-border"}`}><span className="flex gap-3"><input type="radio" checked={!officialMode} onChange={() => setOfficial(false)} /><span><b className="block">Preview operasional</b><small className="text-muted-foreground">Semua status dengan disclaimer non-resmi.</small></span></span></label><label className={`rounded-xl border p-4 ${officialMode ? "border-primary bg-primary-soft" : "border-border"}`}><span className="flex gap-3"><input type="radio" checked={officialMode} onChange={() => setOfficial(true)} /><span><b className="block">Laporan resmi</b><small className="text-muted-foreground">Hanya data Verified dan metadata snapshot.</small></span></span></label></div></fieldset> : <p role="note" className="mt-5 flex gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground"><Info size={19} className="shrink-0 text-primary" />Satker hanya menggunakan preview/export operasional. Pembuatan laporan resmi merupakan kewenangan Pimpinan atau Admin ber-capability.</p>}
      {activeRole === "ADMIN" && <p className="mt-3 flex gap-2 text-xs text-muted-foreground"><CheckCircle size={17} className="text-success" />Capability laporan resmi aktif pada konfigurasi mock Admin ini.</p>}
    </section>

    <section className="grid gap-4 sm:grid-cols-3"><Metric label="Data sesuai filter" value={operationalRows.length} /><Metric label="Layak laporan resmi" value={eligible.length} helper="Status Verified" tone="success" /><Metric label="Belum layak resmi" value={operationalRows.length - eligible.length} helper="Status selain Verified" tone="warning" /></section>

    <section className="surface-card overflow-hidden"><div className="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-center"><div><h2 className="font-bold">Preview · {labels[filter.type]}</h2><p className="text-xs text-muted-foreground">{officialMode ? "Dataset resmi: hanya Verified" : `Dataset operasional dalam scope ${scope.locked ? scope.organizations[0] : "aktif"}`}</p></div><div className="flex gap-2"><button onClick={() => generate("PDF")} disabled={officialMode && eligible.length === 0} className="flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 font-semibold disabled:opacity-50"><FilePdf size={18} />PDF</button><button onClick={() => generate("EXCEL")} disabled={officialMode && eligible.length === 0} className="flex min-h-10 items-center gap-2 rounded-lg bg-primary px-3 font-semibold text-white disabled:opacity-50"><FileXls size={18} />Excel</button></div></div><div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-sm"><thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Organisasi & kegiatan</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Actual</th><th className="px-4 py-3">Deviasi</th><th className="px-5 py-3">Kelengkapan</th></tr></thead><tbody className="divide-y divide-border">{shown.map((row) => <tr key={row.id}><td className="px-5 py-4"><b>{row.activity}</b><small className="block text-muted-foreground">{row.organization} · pagu v{row.budgetVersion}</small></td><td className="px-4 py-4"><StatusBadge status={row.status} /></td><td className="px-4 py-4 tabular-nums">{row.target}%</td><td className="px-4 py-4 tabular-nums">{row.actual}%</td><td className="px-4 py-4 font-semibold tabular-nums">{row.actual - row.target > 0 ? "+" : ""}{row.actual - row.target} poin</td><td className="px-5 py-4 tabular-nums">{row.completeness}%</td></tr>)}</tbody></table></div>{shown.length === 0 && <Empty title="Tidak ada data yang layak" description="Ubah filter atau tunggu laporan berstatus Verified." />}</section>

    <section className="surface-card overflow-hidden"><div className="border-b border-border p-5"><h2 className="font-bold">Riwayat job {copy.eyebrow}</h2><p className="mt-1 text-xs text-muted-foreground">Hanya job yang dibuat dalam ruang kerja role saat ini.</p></div>{jobs.length ? <div className="divide-y divide-border">{jobs.map((job) => <article key={job.id} className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"><div><div className="flex flex-wrap items-center gap-2"><b>{labels[job.filter.type]}</b><span className={job.official ? "status-badge status-verified" : "status-badge status-draft"}>{job.official ? "Resmi" : "Operasional"}</span><span className={job.status === "COMPLETED" ? "status-badge status-verified" : job.status === "FAILED" ? "status-badge status-revision-requested" : "status-badge status-in-review"}>{job.status === "COMPLETED" ? "Siap diunduh" : job.status === "PROCESSING" ? "Diproses" : job.status === "QUEUED" ? "Dalam antrean" : "Gagal"}</span></div><p className="mt-1 text-xs text-muted-foreground">{job.filter.organization === "ALL" ? "Seluruh organisasi" : job.filter.organization} · {job.format} · {job.recordCount} data · {new Date(job.createdAt).toLocaleString("id-ID")}</p>{job.failureReason && <p className="mt-1 text-xs text-destructive">{job.failureReason}</p>}{job.snapshot && <p className="mt-1 text-xs text-muted-foreground">Snapshot {job.snapshot.templateVersion} · {job.snapshot.checksum}</p>}</div>{job.status === "COMPLETED" && <button onClick={() => setMessage("Download disimulasikan pada preview lokal; file final tersedia setelah backend Phase 9.")} className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 font-semibold"><DownloadSimple size={18} />Unduh {job.format}</button>}</article>)}</div> : <Empty title="Belum ada job laporan" description="Job baru akan muncul setelah preview atau export dibuat." />}</section>
  </div>;
}

function Metric({ label, value, helper, tone }: { label: string; value: number; helper?: string; tone?: "success" | "warning" }) { return <article className="surface-card p-5"><small className="text-muted-foreground">{label}</small><strong className={`mt-2 block text-3xl tabular-nums ${tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : ""}`}>{value}</strong>{helper && <p className="mt-1 text-xs text-muted-foreground">{helper}</p>}</article>; }
function Empty({ title, description }: { title: string; description: string }) { return <div className="p-8 text-center"><WarningCircle size={30} className="mx-auto text-muted-foreground" /><h3 className="mt-2 font-bold">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>; }
