"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  DashboardTrendDimension,
  DashboardTrendSeries,
  TrendPoint,
} from "@/features/dashboard/types";
import { cn } from "@/lib/cn";

interface DashboardTrendChartProps {
  series: DashboardTrendSeries[];
}

interface TrendTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    payload?: TrendPoint;
  }>;
}

const dimensionLabels: Record<DashboardTrendDimension, string> = {
  PERFORMANCE: "Kinerja",
  FINANCIAL: "Keuangan",
};

export function DashboardTrendChart({ series }: DashboardTrendChartProps) {
  const [dimension, setDimension] = useState<DashboardTrendDimension>("PERFORMANCE");
  const [programId, setProgramId] = useState("ALL");

  const programOptions = useMemo(() => {
    const options = new Map<string, string>();
    series.forEach((item) => {
      if (item.programId) options.set(item.programId, item.programName);
    });
    return Array.from(options.entries());
  }, [series]);

  const activeSeries = series.find((item) => (
    item.dimension === dimension
    && item.programId === (programId === "ALL" ? null : programId)
  )) ?? series.find((item) => item.dimension === dimension && item.programId === null);

  if (!activeSeries) return null;

  const latest = activeSeries.points.at(-1);
  const deviation = latest ? latest.actual - latest.target : null;
  const scopeLabel = activeSeries.programId ? activeSeries.programName : "Seluruh program";
  const chartLabel = `Tren ${dimensionLabels[dimension].toLowerCase()} kumulatif ${scopeLabel}. ${activeSeries.summary}`;

  return (
    <section className="surface-card min-w-0 p-4 sm:p-5" aria-labelledby="trend-title">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <h2 id="trend-title" className="font-semibold">
            Tren target dan realisasi {dimensionLabels[dimension].toLowerCase()}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Kumulatif Januari–Juni 2026 · {scopeLabel}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-[auto_minmax(220px,1fr)] lg:min-w-[430px]">
          <div className="flex rounded-lg border border-border bg-muted p-1" aria-label="Pilih dimensi tren">
            {(["PERFORMANCE", "FINANCIAL"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={dimension === value}
                onClick={() => setDimension(value)}
                className={cn(
                  "min-h-10 flex-1 rounded-md px-3 text-sm font-semibold",
                  dimension === value
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {dimensionLabels[value]}
              </button>
            ))}
          </div>

          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Program
            <select
              value={programId}
              onChange={(event) => setProgramId(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
            >
              <option value="ALL">Semua program</option>
              {programOptions.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium" aria-label="Legenda grafik">
        <span className="inline-flex items-center gap-2">
          <span className="w-7 border-t-2 border-dashed border-slate-500" aria-hidden="true" />
          Target {dimensionLabels[dimension]}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-7 border-t-[3px] border-primary" aria-hidden="true" />
          Realisasi {dimensionLabels[dimension]}
        </span>
        <span className="text-muted-foreground">Unit: persen kumulatif</span>
      </div>

      <div className="mt-3 h-64 min-w-0" role="img" aria-label={chartLabel}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={activeSeries.points} margin={{ top: 12, right: 16, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              tickMargin={10}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              tickFormatter={(value: number) => `${value}%`}
              width={42}
            />
            <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--border)" }} />
            <Line
              type="linear"
              dataKey="target"
              name={`Target ${dimensionLabels[dimension]}`}
              stroke="var(--muted-foreground)"
              strokeWidth={2}
              strokeDasharray="6 5"
              dot={{ r: 3, fill: "var(--card)", strokeWidth: 2 }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="linear"
              dataKey="actual"
              name={`Realisasi ${dimensionLabels[dimension]}`}
              stroke="var(--primary)"
              strokeWidth={3}
              dot={{ r: 3, fill: "var(--card)", strokeWidth: 2 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {latest && (
        <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border text-sm">
          <div className="bg-card p-3">
            <dt className="text-xs text-muted-foreground">Target {latest.label}</dt>
            <dd className="mt-1 font-semibold tabular-nums">{latest.target}%</dd>
          </div>
          <div className="bg-card p-3">
            <dt className="text-xs text-muted-foreground">Realisasi {latest.label}</dt>
            <dd className="mt-1 font-semibold tabular-nums">{latest.actual}%</dd>
          </div>
          <div className="bg-card p-3">
            <dt className="text-xs text-muted-foreground">Deviasi</dt>
            <dd className={cn("mt-1 font-semibold tabular-nums", deviation !== null && deviation < 0 ? "text-destructive" : "text-success")}>{formatDeviation(deviation)}</dd>
          </div>
        </dl>
      )}

      <div className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
        <p><strong className="text-foreground">Ringkasan:</strong> {activeSeries.summary}</p>
        <p className="mt-1">{activeSeries.aggregationLabel}</p>
      </div>

      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 items-center font-semibold text-primary">Lihat data grafik</summary>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="bg-muted text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Bulan</th>
                <th className="px-3 py-2">Target</th>
                <th className="px-3 py-2">Realisasi</th>
                <th className="px-3 py-2">Deviasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {activeSeries.points.map((point) => (
                <tr key={point.label}>
                  <td className="px-3 py-2 font-medium">{point.label}</td>
                  <td className="px-3 py-2 tabular-nums">{point.target}%</td>
                  <td className="px-3 py-2 tabular-nums">{point.actual}%</td>
                  <td className="px-3 py-2 tabular-nums">{formatDeviation(point.actual - point.target)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function TrendTooltip({ active, label, payload }: TrendTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-md">
      <p className="font-semibold">{label}</p>
      <dl className="mt-2 space-y-1 tabular-nums">
        <div className="flex min-w-40 justify-between gap-4"><dt>Target</dt><dd>{point.target}%</dd></div>
        <div className="flex justify-between gap-4"><dt>Realisasi</dt><dd>{point.actual}%</dd></div>
        <div className="flex justify-between gap-4 border-t border-border pt-1 font-semibold"><dt>Deviasi</dt><dd>{formatDeviation(point.actual - point.target)}</dd></div>
      </dl>
    </div>
  );
}

function formatDeviation(value: number | null) {
  if (value === null) return "N/A";
  if (value < 0) return `−${Math.abs(value)} pp`;
  return `${value > 0 ? "+" : ""}${value} pp`;
}
