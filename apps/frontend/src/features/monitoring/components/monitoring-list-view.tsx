"use client";

import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  Funnel,
  PencilSimple,
  Plus,
  WarningCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo } from "react";

import { SeverityBadge } from "@/components/ui/severity-badge";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  submissionStatuses,
  submissionStatusLabels,
} from "@/features/workflow/domain";

import { getCompleteness, isSatkerEditable } from "../domain/policy";
import type {
  MonitoringItem,
  SubmissionStatus,
} from "../domain/types";
import { useMonitoring } from "./monitoring-provider";

interface MonitoringListViewProps {
  actionable?: boolean;
  query?: string;
  status?: string;
  fiscalYear?: string;
  periodId?: string;
  scenario?: string;
}

export function MonitoringListView({
  actionable = false,
  query = "",
  status = "",
  fiscalYear = "2026",
  periodId = "",
  scenario = "",
}: MonitoringListViewProps) {
  const { items, loading, error, reset } = useMonitoring();
  const validStatus = submissionStatuses.includes(status as SubmissionStatus)
    ? (status as SubmissionStatus)
    : "";

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("id-ID");

    return items.filter((item) => {
      const matchesQuery = !normalized
        || [item.code, item.program, item.activity, item.indicator].some((value) =>
          value.toLocaleLowerCase("id-ID").includes(normalized),
        );

      return matchesQuery
        && (!actionable || isSatkerEditable(item))
        && (!validStatus || item.status === validStatus)
        && (!fiscalYear || item.fiscalYear === Number(fiscalYear))
        && (!periodId || item.periodId === periodId);
    });
  }, [actionable, fiscalYear, items, periodId, query, validStatus]);

  const actionCount = items.filter(isSatkerEditable).length;
  const reviewCount = items.filter((item) =>
    ["SUBMITTED", "IN_REVIEW", "RESUBMITTED"].includes(item.status),
  ).length;
  const periods = Array.from(
    new Map(items.map((item) => [item.periodId, item.period])).entries(),
  );
  const hasFieldFilters = Boolean(query || validStatus || periodId);
  const clearFiltersHref = actionable
    ? "/monitoring?actionable=1#monitoring-list-title"
    : "/monitoring";

  if (scenario === "error") {
    return (
      <div className="surface-card">
        <ErrorState message="Simulasi error envelope API: layanan monitoring sementara tidak tersedia." />
      </div>
    );
  }

  if (scenario === "empty") {
    return (
      <div className="surface-card">
        <EmptyState actionable={actionable} filtered={false} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
            Ruang kerja Satker
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Monitoring Saya
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Pantau target, aktual, deviasi, isi realisasi, dan tindak lanjuti
            laporan dalam scope Dinas Kesehatan.
          </p>
        </div>

        {actionable ? (
          <Link
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
            href="/monitoring"
          >
            <ArrowLeft aria-hidden="true" size={18} />
            Lihat semua monitoring
          </Link>
        ) : (
          <Link
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            href="/monitoring?actionable=1#monitoring-list-title"
          >
            <Plus aria-hidden="true" size={18} weight="bold" />
            Isi realisasi
          </Link>
        )}
      </header>

      <section
        aria-label="Ringkasan monitoring"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {[
          ["Total item", items.length, "Scope Dinas Kesehatan"],
          ["Perlu tindakan", actionCount, "Draft atau revisi · periode Open"],
          ["Dalam proses", reviewCount, "Dikirim atau direview"],
          [
            "Verified",
            items.filter((item) => item.status === "VERIFIED").length,
            "Dapat menjadi data resmi",
          ],
        ].map(([label, value, helper]) => (
          <article key={label} className="surface-card p-4">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
              {value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{helper}</p>
          </article>
        ))}
      </section>

      {actionable && (
        <div className="rounded-xl border border-blue-200 bg-primary-soft p-4 text-blue-950">
          <p className="font-semibold">Pilih item yang akan diisi</p>
          <p className="mt-1 text-sm">
            Daftar hanya memuat monitoring item berstatus Draft atau Revision
            Requested pada periode Open. Program ditampilkan sebagai konteks
            setiap kegiatan dan indikator.
          </p>
        </div>
      )}

      <section
        aria-labelledby="monitoring-list-title"
        className="surface-card overflow-hidden"
      >
        <div className="border-b border-border p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="monitoring-list-title"
                className="text-base font-semibold text-foreground"
              >
                {actionable
                  ? "Monitoring item yang dapat diisi"
                  : "Daftar monitoring item"}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {actionable
                  ? `${filtered.length} item dapat ditindaklanjuti.`
                  : `${filtered.length} dari ${items.length} item ditampilkan.`}
              </p>
            </div>

            <button
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-muted-foreground hover:bg-muted"
              type="button"
              onClick={() => void reset()}
            >
              <ArrowCounterClockwise aria-hidden="true" size={16} />
              Reset data preview
            </button>
          </div>

          <form
            action="/monitoring"
            className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_160px_190px_220px_auto]"
          >
            {actionable && <input name="actionable" type="hidden" value="1" />}
            <label>
              <span className="sr-only">Cari monitoring item</span>
              <input
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                defaultValue={query}
                name="q"
                placeholder="Cari program, kegiatan, atau indikator"
              />
            </label>
            <label>
              <span className="sr-only">Tahun anggaran</span>
              <select
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                defaultValue={fiscalYear}
                name="fiscalYear"
              >
                <option value="2026">Tahun 2026</option>
              </select>
            </label>
            <label>
              <span className="sr-only">Periode</span>
              <select
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                defaultValue={periodId}
                name="periodId"
              >
                <option value="">Semua periode</option>
                {periods.map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Status</span>
              <select
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                defaultValue={validStatus}
                name="status"
              >
                <option value="">Semua status</option>
                {(actionable
                  ? submissionStatuses.filter((value) =>
                    ["DRAFT", "REVISION_REQUESTED"].includes(value),
                  )
                  : submissionStatuses
                ).map((value) => (
                  <option key={value} value={value}>
                    {submissionStatusLabels[value]}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted"
              type="submit"
            >
              <Funnel aria-hidden="true" size={18} />
              Terapkan
            </button>
          </form>

          {(actionable || hasFieldFilters) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">Filter aktif:</span>
              {actionable && (
                <span className="rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary">
                  Dapat diisi
                </span>
              )}
              {query && (
                <span className="rounded-full bg-muted px-2.5 py-1">
                  Pencarian: {query}
                </span>
              )}
              {validStatus && (
                <span className="rounded-full bg-muted px-2.5 py-1">
                  {submissionStatusLabels[validStatus]}
                </span>
              )}
              {periodId && (
                <span className="rounded-full bg-muted px-2.5 py-1">
                  {periods.find(([id]) => id === periodId)?.[1]}
                </span>
              )}
              {hasFieldFilters && (
                <Link
                  className="font-semibold text-primary hover:underline"
                  href={clearFiltersHref}
                >
                  Hapus filter pencarian
                </Link>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <ListSkeleton />
        ) : error ? (
          <ErrorState message={error} />
        ) : filtered.length === 0 ? (
          <EmptyState actionable={actionable} filtered={hasFieldFilters} />
        ) : (
          <MonitoringRows actionable={actionable} items={filtered} />
        )}
      </section>
    </div>
  );
}

function MonitoringRows({
  actionable,
  items,
}: {
  actionable: boolean;
  items: MonitoringItem[];
}) {
  return (
    <>
      <div className="divide-y divide-border md:hidden">
        {items.map((item) => {
          const href = actionable
            ? `/monitoring/${item.id}/realisasi`
            : `/monitoring/${item.id}`;

          return (
            <article key={item.id} className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                {item.program}
              </p>
              <h3 className="mt-1 font-semibold text-foreground">{item.activity}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{item.indicator}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.code} · {item.period} {item.fiscalYear}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <StatusBadge status={item.status} />
                <SeverityBadge severity={item.severity} />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Target/Aktual:{" "}
                <strong className="text-foreground">
                  {formatTarget(item.target)} / {item.actual}%
                </strong>{" "}
                · Kelengkapan {formatCompleteness(getCompleteness(item))}
              </p>
              <Link
                className={
                  actionable
                    ? "mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                    : "mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted"
                }
                href={href}
              >
                {actionable ? (
                  <PencilSimple aria-hidden="true" size={18} />
                ) : (
                  <ArrowRight aria-hidden="true" size={18} />
                )}
                {actionable ? actionLabel(item) : "Lihat detail"}
              </Link>
            </article>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[1080px] border-collapse text-left">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-5 py-3">Program, kegiatan, dan indikator</th>
              <th className="px-4 py-3">Target / aktual</th>
              <th className="px-4 py-3">Kelengkapan</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3"><span className="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => {
              const completeness = getCompleteness(item);
              const href = actionable
                ? `/monitoring/${item.id}/realisasi`
                : `/monitoring/${item.id}`;

              return (
                <tr key={item.id} className="group hover:bg-slate-50/80">
                  <td className="max-w-lg px-5 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                      {item.program}
                    </p>
                    <Link
                      className="mt-1 block font-semibold text-foreground group-hover:text-primary"
                      href={href}
                    >
                      {item.activity}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.indicator}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.code} · {item.period} {item.fiscalYear}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-sm tabular-nums">
                    <strong>{formatTarget(item.target)}</strong>
                    <span className="mx-1 text-slate-300">/</span>
                    {item.actual}%
                  </td>
                  <td className="px-4 py-4 text-xs font-semibold tabular-nums">
                    {completeness === null ? "N/A" : `${completeness}%`}
                  </td>
                  <td className="px-4 py-4">
                    <SeverityBadge severity={item.severity} />
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      aria-label={`${actionable ? actionLabel(item) : "Buka detail"} ${item.code}`}
                      className={
                        actionable
                          ? "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-white hover:bg-primary-hover"
                          : "inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-primary"
                      }
                      href={href}
                    >
                      {actionable && <span>{actionLabel(item)}</span>}
                      {actionable ? (
                        <PencilSimple aria-hidden="true" size={18} />
                      ) : (
                        <ArrowRight aria-hidden="true" size={18} />
                      )}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function actionLabel(item: MonitoringItem) {
  return item.status === "REVISION_REQUESTED"
    ? "Perbaiki laporan"
    : "Isi realisasi";
}

function formatTarget(target: number | null) {
  return target === null ? "N/A" : `${target}%`;
}

function formatCompleteness(completeness: number | null) {
  return completeness === null ? "N/A" : `${completeness}%`;
}

function ListSkeleton() {
  return (
    <div aria-busy="true" className="space-y-3 p-5">
      <span className="sr-only">Memuat daftar monitoring</span>
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="px-5 py-14 text-center">
      <WarningCircle className="mx-auto text-destructive" size={30} />
      <p className="mt-3 font-semibold">Data gagal dimuat</p>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function EmptyState({
  actionable,
  filtered,
}: {
  actionable: boolean;
  filtered: boolean;
}) {
  const title = actionable
    ? "Tidak ada item yang dapat diisi"
    : filtered
      ? "Tidak ada hasil filter"
      : "Belum ada monitoring item";
  const description = actionable
    ? "Item Draft atau Revision Requested pada periode Open akan muncul di sini."
    : filtered
      ? "Ubah atau hapus filter untuk melihat item lain."
      : "Item akan tampil setelah Admin menyiapkan baseline.";

  return (
    <div className="px-5 py-14 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      {(filtered || actionable) && (
        <Link
          className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
          href="/monitoring"
        >
          {actionable ? "Lihat semua monitoring" : "Hapus filter"}
        </Link>
      )}
    </div>
  );
}
