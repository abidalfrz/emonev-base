import type { Severity } from "@/features/monitoring/domain/types";
import { cn } from "@/lib/cn";

const severityLabels: Record<Severity, string> = {
  ON_TRACK: "On Track",
  WARNING: "Warning",
  CRITICAL: "Critical",
};

const severityClasses: Record<Severity, string> = {
  ON_TRACK: "border-emerald-200 bg-emerald-50 text-emerald-700",
  WARNING: "border-amber-200 bg-amber-50 text-amber-700",
  CRITICAL: "border-red-200 bg-red-50 text-red-700",
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold",
        severityClasses[severity],
      )}
    >
      {severityLabels[severity]}
    </span>
  );
}
