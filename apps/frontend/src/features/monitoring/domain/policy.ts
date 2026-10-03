import type { AllowedAction, CompletenessCheck, FinancialCalculation, MonitoringItem, RealizationDraftRequest, Severity, SubmissionStatus } from "./types";

export const SATKER_SCOPE_ID = "10000000-0000-4000-8000-000000000001";

export function getAllowedActions(item: MonitoringItem): AllowedAction[] {
  if (item.periodState === "CLOSED") return [];
  return item.allowedActions;
}

export function isSatkerEditable(item: MonitoringItem) {
  return item.periodState === "OPEN"
    && ["DRAFT", "REVISION_REQUESTED"].includes(item.status);
}

export function getEffectiveSeverity(item: MonitoringItem): Severity {
  if (!Number.isFinite(item.actual)) return item.severity;

  let performanceGap: number | null = null;
  const direction = item.performanceDirection ?? "HIGHER_IS_BETTER";

  if (direction === "TARGET_RANGE") {
    const minimum = item.targetRangeMinimum;
    const maximum = item.targetRangeMaximum;
    if (minimum == null || maximum == null || minimum > maximum) return item.severity;
    if (item.actual >= minimum && item.actual <= maximum) performanceGap = 0;
    else {
      const nearestBoundary = item.actual < minimum ? minimum : maximum;
      if (nearestBoundary === 0) return item.severity;
      performanceGap = item.actual < minimum
        ? ((item.actual - minimum) / Math.abs(minimum)) * 100
        : ((maximum - item.actual) / Math.abs(maximum)) * 100;
    }
  } else {
    if (item.target === null) return item.severity;
    if (item.target === 0) {
      const favorable = direction === "LOWER_IS_BETTER" ? item.actual <= 0 : item.actual >= 0;
      return favorable ? "ON_TRACK" : item.severity;
    }
    const deviationPercentage = ((item.actual - item.target) / Math.abs(item.target)) * 100;
    performanceGap = direction === "LOWER_IS_BETTER" ? -deviationPercentage : deviationPercentage;
  }

  if (performanceGap >= 0) return "ON_TRACK";
  if (performanceGap >= -10) return "WARNING";
  return "CRITICAL";
}

export function getFinancialCalculation(
  item: Pick<MonitoringItem, "budget" | "budgetRealization" | "financialTarget">,
): FinancialCalculation {
  const actual = item.budget > 0 ? item.budgetRealization / item.budget * 100 : null;
  const target = item.financialTarget;
  if (target === null || actual === null) {
    return { target, actual, deviation: null, performanceGap: null, severity: null };
  }

  const deviation = actual - target;
  if (target === 0) {
    return { target, actual, deviation, performanceGap: null, severity: null };
  }
  const performanceGap = deviation / Math.abs(target) * 100;
  const severity: Severity = performanceGap >= 0
    ? "ON_TRACK"
    : performanceGap >= -10
      ? "WARNING"
      : "CRITICAL";
  return { target, actual, deviation, performanceGap, severity };
}

export function isCauseRequired(severity: Severity) {
  return severity === "WARNING" || severity === "CRITICAL";
}

export function isFollowUpRequired(severity: Severity) {
  return severity === "CRITICAL";
}

export interface ChecklistRequirements {
  requireHps?: boolean;
  requireOffers?: boolean;
  requireEvidence?: boolean;
}

export function getCompletenessChecks(item: MonitoringItem, requirements?: ChecklistRequirements): CompletenessCheck[] {
  const severity = getEffectiveSeverity(item);
  const causeRequired = isCauseRequired(severity);
  const followUpRequired = isFollowUpRequired(severity);
  const packages = item.packages ?? [];
  return [
    { key: "target", label: "Target tersedia", complete: item.targetAvailable && item.target !== null, required: true },
    { key: "periodic", label: "Realisasi periodik terisi", complete: Number.isFinite(item.periodicActual), fieldHref: "#periodicActual", required: true },
    { key: "cumulative", label: "Realisasi kumulatif terisi dan valid", complete: Number.isFinite(item.actual) && item.actual >= item.periodicActual, fieldHref: "#cumulativeActual", required: true },
    { key: "budget", label: "Realisasi anggaran terisi", complete: Number.isFinite(item.budgetRealization) && item.budgetRealization >= 0, fieldHref: "#budgetRealization", required: true },
    { key: "notes", label: "Narasi capaian minimal 20 karakter", complete: item.narrative.trim().length >= 20, fieldHref: "#narrative", required: true },
    { key: "cause", label: "Penyebab deviasi dijelaskan", complete: !causeRequired || item.cause.trim().length >= 10, fieldHref: "#cause", required: causeRequired },
    { key: "followUp", label: "Tindak lanjut deviasi dijelaskan", complete: !followUpRequired || item.followUp.trim().length >= 10, fieldHref: "#followUp", required: followUpRequired },
    ...(requirements?.requireHps ? [{ key: "hps", label: "HPS tersedia", complete: packages.some((entry) => entry.hps > 0), required: true }] : []),
    ...(requirements?.requireOffers ? [{ key: "offers", label: "Penawaran terpilih tersedia", complete: packages.some((entry) => (entry.offers ?? []).some((offer) => offer.selected)), required: true }] : []),
    { key: "evidence", label: "Bukti dukung tersedia", complete: item.evidences.some((file) => file.status === "UPLOADED"), required: requirements?.requireEvidence ?? false },
  ];
}

export function getCompleteness(item: MonitoringItem, requirements?: ChecklistRequirements) {
  const required = getCompletenessChecks(item, requirements).filter((check) => check.required);
  const completed = required.filter((check) => check.complete).length;
  return required.length === 0 ? null : Math.round((completed / required.length) * 100);
}

export function canSubmit(item: MonitoringItem) {
  return getCompletenessChecks(item).filter((check) => check.required).every((check) => check.complete);
}

export function assertSatkerMutation(item: MonitoringItem, action: "SAVE_DRAFT" | "SUBMIT" | "RESUBMIT") {
  if (item.organizationId !== SATKER_SCOPE_ID) throw new DomainPreviewError("ORGANIZATION_SCOPE_DENIED", "Item berada di luar Organization Scope Anda.");
  if (item.periodState !== "OPEN") throw new DomainPreviewError("PERIOD_NOT_OPEN", "Periode telah ditutup. Data hanya dapat dilihat.");
  if (action === "SAVE_DRAFT" && !["DRAFT", "REVISION_REQUESTED"].includes(item.status)) throw new DomainPreviewError("WORKFLOW_TRANSITION_NOT_ALLOWED", "Status saat ini tidak dapat diedit oleh Satker.");
  if (action === "SUBMIT" && item.status !== "DRAFT") throw new DomainPreviewError("WORKFLOW_TRANSITION_NOT_ALLOWED", "Hanya Draft yang dapat disubmit.");
  if (action === "RESUBMIT" && item.status !== "REVISION_REQUESTED") throw new DomainPreviewError("WORKFLOW_TRANSITION_NOT_ALLOWED", "Hanya laporan Revision Requested yang dapat dikirim ulang.");
  if ((action === "SUBMIT" || action === "RESUBMIT") && !item.targetAvailable) throw new DomainPreviewError("TARGET_NOT_FOUND", "Target baseline tidak ditemukan untuk item ini.");
  if ((action === "SUBMIT" || action === "RESUBMIT") && !canSubmit(item)) throw new DomainPreviewError("VALIDATION_FAILED", "Lengkapi seluruh persyaratan wajib sebelum mengirim laporan.");
}

export function applyDraft(item: MonitoringItem, payload: RealizationDraftRequest): MonitoringItem {
  assertSatkerMutation(item, "SAVE_DRAFT");
  if (payload.version !== item.version) throw new DomainPreviewError("CONCURRENCY_CONFLICT", "Data telah berubah. Muat ulang sebelum menyimpan.");
  const value = (dimension: "PERFORMANCE" | "FINANCIAL", valueType: "PERIODIC" | "CUMULATIVE") => Number(payload.values.find((entry) => entry.dimension === dimension && entry.valueType === valueType)?.actual ?? 0);
  const next: MonitoringItem = {
    ...item,
    periodicActual: value("PERFORMANCE", "PERIODIC"),
    actual: value("PERFORMANCE", "CUMULATIVE"),
    budgetRealization: value("FINANCIAL", "CUMULATIVE"),
    narrative: payload.notes?.trim() ?? "",
    cause: payload.cause?.trim() ?? "",
    followUp: payload.followUpPlan?.trim() ?? "",
    version: item.version + 1,
    updatedAt: new Date().toISOString(),
  };
  return { ...next, severity: getEffectiveSeverity(next) };
}

export function applySatkerTransition(item: MonitoringItem, action: "SUBMIT" | "RESUBMIT"): MonitoringItem {
  assertSatkerMutation(item, action);
  const toStatus: SubmissionStatus = action === "SUBMIT" ? "SUBMITTED" : "RESUBMITTED";
  const occurredAt = new Date().toISOString();
  return { ...item, status: toStatus, allowedActions: [], version: item.version + 1, updatedAt: occurredAt, history: [...item.history, { id: crypto.randomUUID(), action, fromStatus: item.status, toStatus, actor: "Dewi Anggraini", occurredAt }] };
}

export class DomainPreviewError extends Error {
  constructor(public readonly code: string, message: string) { super(message); this.name = "DomainPreviewError"; }
}
