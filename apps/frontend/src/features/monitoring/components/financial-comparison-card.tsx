import { CurrencyCircleDollar } from "@phosphor-icons/react";

import { SeverityBadge } from "@/components/ui/severity-badge";
import { cn } from "@/lib/cn";
import { formatPercentage, formatRupiah } from "@/lib/format/id";
import { getFinancialCalculation } from "../domain/policy";

interface FinancialComparisonCardProps {
  budget: number;
  budgetVersion: number;
  budgetRealization: number;
  financialTarget: number | null;
  heading?: string;
  headingId: string;
  wide?: boolean;
}

function formatDeviation(value: number | null) {
  if (value === null) return "N/A";
  const formatted = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(Math.abs(value));
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatted} pp`;
}

export function FinancialComparisonCard({
  budget,
  budgetVersion,
  budgetRealization,
  financialTarget,
  heading = "Anggaran dan capaian keuangan",
  headingId,
  wide = false,
}: FinancialComparisonCardProps) {
  const calculation = getFinancialCalculation({ budget, budgetRealization, financialTarget });
  const targetNominal = calculation.target === null ? null : budget * calculation.target / 100;

  return (
    <section className="surface-card min-w-0 p-5" aria-labelledby={headingId}>
      <div className="flex min-w-0 items-center gap-2">
        <CurrencyCircleDollar size={20} className="text-primary" aria-hidden="true" />
        <h2 id={headingId} className="text-base font-semibold">{heading}</h2>
      </div>

      <dl className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
        <div className="min-w-0 rounded-lg bg-muted p-4">
          <dt className="text-xs text-muted-foreground">Pagu aktif · Versi {budgetVersion}</dt>
          <dd className="tabular-nums mt-1 break-words text-base font-bold leading-tight">{formatRupiah(budget)}</dd>
        </div>
        <div className="min-w-0 rounded-lg bg-muted p-4">
          <dt className="text-xs text-muted-foreground">Realisasi keuangan kumulatif</dt>
          <dd className="tabular-nums mt-1 break-words text-base font-bold leading-tight">{formatRupiah(budgetRealization)}</dd>
        </div>
      </dl>

      <dl className={cn(
        "mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2",
        wide && "xl:grid-cols-4",
      )}>
        <div className="min-w-0">
          <dt className="text-xs font-medium text-muted-foreground">Target keuangan kumulatif</dt>
          <dd className="tabular-nums mt-1 text-lg font-bold">{formatPercentage(calculation.target)}</dd>
          <p className="mt-1 text-xs text-muted-foreground">
            {targetNominal === null ? "Target keuangan belum ditetapkan" : `Setara ${formatRupiah(targetNominal)}`}
          </p>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-medium text-muted-foreground">Realisasi terhadap pagu</dt>
          <dd className="tabular-nums mt-1 text-lg font-bold">{formatPercentage(calculation.actual)}</dd>
          <p className="mt-1 text-xs text-muted-foreground">Actual keuangan kumulatif</p>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-medium text-muted-foreground">Deviasi keuangan</dt>
          <dd className={cn(
            "tabular-nums mt-1 text-lg font-bold",
            calculation.deviation === null
              ? "text-foreground"
              : calculation.deviation < 0
                ? "text-destructive"
                : "text-success",
          )}>
            {formatDeviation(calculation.deviation)}
          </dd>
          <p className="mt-1 text-xs text-muted-foreground">Actual − Target</p>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-medium text-muted-foreground">Severity keuangan</dt>
          <dd className="mt-2">
            {calculation.severity
              ? <SeverityBadge severity={calculation.severity} />
              : <span className="text-sm font-semibold text-muted-foreground">Belum dapat dinilai</span>}
          </dd>
          <p className="mt-2 text-xs text-muted-foreground">
            {calculation.performanceGap === null
              ? "Performance Gap tidak tersedia"
              : `Performance Gap ${formatPercentage(calculation.performanceGap)}`}
          </p>
        </div>
      </dl>

    </section>
  );
}
