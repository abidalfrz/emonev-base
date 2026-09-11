"use client";

import {
  ArrowRight,
  CheckCircle,
  FileX,
  Funnel,
  ListChecks,
  MagnifyingGlass,
  WarningCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateTime, formatPercentage } from "@/lib/format/id";
import { cn } from "@/lib/cn";
import { deviationLabel, getDeviation, isInPimpinanScope } from "../domain/policy";
import type { ReviewItem } from "../domain/types";
import { useReview } from "./review-provider";

type QueueTab = "pending" | "resubmitted" | "verified";

const tabLabels: Record<QueueTab, string> = {
  pending: "Pending Review",
  resubmitted: "Dikirim Ulang",
  verified: "Verified",
};

function matchesTab(item: ReviewItem, tab: QueueTab) {
  if (tab === "pending") return item.status === "SUBMITTED" || item.status === "RESUBMITTED";
  if (tab === "resubmitted") return item.status === "RESUBMITTED";
  return item.status === "VERIFIED";
}

interface ReviewQueueViewProps {
  tab?: QueueTab;
  organizationId?: string;
  scenario?: string;
}

export function ReviewQueueView({
  tab = "pending",
  organizationId = "",
  scenario,
}: ReviewQueueViewProps) {
  const { items, loading, error, reset } = useReview();
  const [query, setQuery] = useState("");
  const [organization, setOrganization] = useState(organizationId);
  const organizations = useMemo(
    () => [...new Map(items.filter(isInPimpinanScope).map((item) => [item.organizationId, item.organization])).entries()],
    [items],
  );
  const filtered = items.filter(
    (item) =>
      isInPimpinanScope(item) &&
      matchesTab(item, tab) &&
      (!organization || item.organizationId === organization) &&
      (!query ||
        [item.code, item.activity, item.organization, item.program]
          .join(" ")
          .toLocaleLowerCase("id-ID")
          .includes(query.toLocaleLowerCase("id-ID"))),
  );
  const visible = scenario === "empty" ? [] : filtered;

  if (loading) {
    return <div role="status" className="surface-card p-8 text-sm text-muted-foreground">Memuat antrean review…</div>;
  }

  if (error || scenario === "error") {
    return (
      <div role="alert" className="surface-card border-red-200 p-6">
        <h1 className="text-lg font-semibold">Antrean review gagal dimuat</h1>
        <p className="mt-1 text-sm text-muted-foreground">{error ?? "Mock API sedang tidak tersedia."}</p>
        <button type="button" onClick={() => void reset()} className="mt-4 min-h-11 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover">Muat ulang</button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/pimpinan" className="inline-flex min-h-11 items-center sm:min-h-0">Dashboard Pimpinan</Link>
            <span aria-hidden="true">/</span>
            <span className="text-foreground">Antrean Review</span>
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Evaluasi submission</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Antrean review lintas OPD</h1>
          <p className="mt-1 text-sm text-muted-foreground">Periksa target, actual, deviasi, anggaran, narasi, dan evidence sebelum mengambil keputusan.</p>
        </div>
        <button type="button" onClick={() => void reset()} className="min-h-11 self-start rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">Reset data preview</button>
      </div>

      <nav aria-label="Status antrean" className="mt-6 flex gap-1 overflow-x-auto border-b border-border">
        {(Object.keys(tabLabels) as QueueTab[]).map((key) => (
          <Link key={key} href={`/pimpinan/review?tab=${key}`} aria-current={tab === key ? "page" : undefined} className={cn("min-h-11 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold", tab === key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>{tabLabels[key]}</Link>
        ))}
      </nav>

      <section aria-label="Filter antrean" className="surface-card mt-5 grid gap-3 p-4 md:grid-cols-[minmax(240px,1fr)_minmax(200px,.5fr)_auto] md:items-end">
        <label>
          <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Cari submission</span>
          <span className="relative block">
            <MagnifyingGlass size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Kode, kegiatan, program, atau OPD" className="min-h-11 w-full rounded-lg border border-border bg-card pl-10 pr-3 text-sm" />
          </span>
        </label>
        <label>
          <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Organization</span>
          <select value={organization} onChange={(event) => setOrganization(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm">
            <option value="">Seluruh OPD</option>
            {organizations.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-muted-foreground"><Funnel size={18} aria-hidden="true" />{visible.length} hasil</span>
      </section>

      {visible.length === 0 ? (
        <section className="surface-card mt-5 grid min-h-72 place-items-center p-8 text-center">
          <div>
            <span className="mx-auto grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground"><ListChecks size={26} aria-hidden="true" /></span>
            <h2 className="mt-4 text-lg font-semibold">{scenario === "empty" ? "Antrean sedang kosong" : "Tidak ada hasil filter"}</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">{scenario === "empty" ? "Tidak ada Submission atau Resubmitted yang menunggu review pada skenario ini." : "Ubah kata kunci, tab, atau Organization untuk menampilkan data lain."}</p>
            {scenario === "empty" && <Link href="/pimpinan/review" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">Lihat antrean padat</Link>}
          </div>
        </section>
      ) : (
        <section className="surface-card mt-5 overflow-hidden" aria-labelledby="queue-table-title">
          <div className="border-b border-border p-5">
            <h2 id="queue-table-title" className="text-base font-semibold">{tabLabels[tab]}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{visible.length} submission dalam Organization Scope Pimpinan</p>
          </div>

          <div className="divide-y divide-border xl:hidden">
            {visible.map((item) => {
              const deviation = getDeviation(item);
              return (
                <article key={item.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold">{item.activity}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{item.code} · Revisi {item.revisionNumber}</p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-3 text-sm font-medium">{item.organization}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.program}</p>
                  <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-muted p-3 text-sm">
                    <div><dt className="text-xs text-muted-foreground">Target / Actual</dt><dd className="mt-1 font-semibold tabular-nums">{formatPercentage(item.target)} / {formatPercentage(item.actual)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Deviasi</dt><dd className={cn("mt-1 font-semibold tabular-nums", deviation.favorable ? "text-success" : "text-destructive")}>{deviation.value === null ? "N/A" : `${deviation.value > 0 ? "+" : ""}${deviation.value} pp`}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Kelengkapan</dt><dd className="mt-1 font-semibold tabular-nums">{item.completeness}%</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Evidence</dt><dd className="mt-1 font-semibold">{item.evidences.length ? `${item.evidences.length} file` : "Tidak tersedia"}</dd></div>
                  </dl>
                  <p className="mt-3 text-xs text-muted-foreground">Dikirim {item.submittedBy} · {formatDateTime(item.submittedAt)}</p>
                  <Link href={`/pimpinan/review/${item.code}`} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover">Evaluasi <ArrowRight size={18} aria-hidden="true" /></Link>
                </article>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto xl:block">
            <table className="w-full min-w-[1120px] text-left">
              <thead><tr className="bg-muted text-[11px] uppercase tracking-wide text-muted-foreground"><th className="px-5 py-3">Submission</th><th className="px-4 py-3">Organization</th><th className="px-4 py-3">Dikirim</th><th className="px-4 py-3">Target / Actual</th><th className="px-4 py-3">Deviasi</th><th className="px-4 py-3">Kelengkapan</th><th className="px-4 py-3">Evidence</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody className="divide-y divide-border">
                {visible.map((item) => {
                  const deviation = getDeviation(item);
                  return (
                    <tr key={item.id} className="align-top hover:bg-slate-50">
                      <td className="px-5 py-4"><Link href={`/pimpinan/review/${item.code}`} className="inline-flex min-h-11 max-w-[260px] items-center font-semibold hover:text-primary">{item.activity}</Link><p className="mt-1 text-xs text-muted-foreground">{item.code} · Revisi {item.revisionNumber}</p></td>
                      <td className="px-4 py-4 text-sm">{item.organization}<p className="mt-1 max-w-44 truncate text-xs text-muted-foreground">{item.program}</p></td>
                      <td className="px-4 py-4 text-xs"><span className="font-medium text-foreground">{item.submittedBy}</span><p className="mt-1 text-muted-foreground">{formatDateTime(item.submittedAt)}</p></td>
                      <td className="tabular-nums px-4 py-4 text-sm"><span className="font-semibold">{formatPercentage(item.target)}</span><span className="mx-1 text-slate-300">/</span>{formatPercentage(item.actual)}</td>
                      <td className="px-4 py-4"><span className={cn("tabular-nums font-semibold", deviation.favorable ? "text-success" : "text-destructive")}>{deviation.value === null ? "N/A" : `${deviation.value > 0 ? "+" : ""}${deviation.value} pp`}</span><p className="mt-1 max-w-40 text-xs text-muted-foreground">{deviationLabel(item.performanceDirection, deviation.favorable)}</p></td>
                      <td className="px-4 py-4"><span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", item.completeness === 100 ? "bg-green-50 text-success" : "bg-amber-50 text-warning")}>{item.completeness === 100 ? <CheckCircle size={15} aria-hidden="true" /> : <WarningCircle size={15} aria-hidden="true" />}{item.completeness}%</span></td>
                      <td className="px-4 py-4">{item.evidences.length ? <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success"><CheckCircle size={16} aria-hidden="true" />{item.evidences.length} file</span> : <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive"><FileX size={16} aria-hidden="true" />Tidak tersedia</span>}</td>
                      <td className="px-4 py-4"><StatusBadge status={item.status} /></td>
                      <td className="px-4 py-4 text-right"><Link href={`/pimpinan/review/${item.code}`} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary-soft">Evaluasi <ArrowRight size={16} aria-hidden="true" /></Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <aside className="mt-5 rounded-xl border border-blue-200 bg-primary-soft p-4 text-xs text-blue-950">
        <p className="font-semibold">Skenario preview Phase 4</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            ["/pimpinan/review", "Queue padat"],
            ["/pimpinan/review?scenario=empty", "Queue kosong"],
            ["/pimpinan/review?scenario=error", "Load error"],
            ["/pimpinan/review/MON-2026-075", "Submission tidak lengkap"],
            ["/pimpinan/review/MON-2026-076", "Evidence unavailable"],
            ["/pimpinan/review/MON-2026-073?scenario=stale", "Stale action"],
            ["/pimpinan/review/MON-2026-077", "Re-open tidak berizin"],
            ["/pimpinan/review/MON-2026-079", "Period closed"],
            ["/pimpinan/review/MON-2026-083", "Di luar scope"],
          ].map(([href, label]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center rounded-lg bg-card px-3 font-medium hover:bg-blue-50">{label}</Link>)}
        </div>
      </aside>
    </div>
  );
}
