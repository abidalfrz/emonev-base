import { DomainPreviewError } from "@/features/monitoring/domain/policy";
import type { SubmissionStatus } from "@/features/monitoring/domain/types";

import type { PerformanceDirection, ReviewAction, ReviewCommand, ReviewItem } from "./types";

export const PIMPINAN_SCOPE_IDS = [
  "10000000-0000-4000-8000-000000000001",
  "10000000-0000-4000-8000-000000000002",
  "10000000-0000-4000-8000-000000000003",
  "10000000-0000-4000-8000-000000000004",
] as const;

export function isInPimpinanScope(item: ReviewItem) {
  if (typeof item.inPimpinanScope === "boolean") return item.inPimpinanScope;
  return (PIMPINAN_SCOPE_IDS as readonly string[]).includes(item.organizationId);
}

export function getReviewActions(item: ReviewItem): ReviewAction[] {
  if (!isInPimpinanScope(item) || item.periodState !== "OPEN") return [];
  if (item.status === "SUBMITTED" || item.status === "RESUBMITTED") return ["START_REVIEW"];
  if (item.status === "IN_REVIEW") return ["REQUEST_REVISION", "VERIFY"];
  if (item.status === "VERIFIED" && item.canReopen) return ["REOPEN"];
  return [];
}

export function getDeviation(item: ReviewItem) {
  if (item.target === null) return { value: null, favorable: null };
  const value = item.actual - item.target;
  const favorable = item.performanceDirection === "HIGHER_IS_BETTER" ? value >= 0 : value <= 0;
  return { value, favorable };
}

export function assertPimpinanTransition(item: ReviewItem, action: ReviewAction, command: ReviewCommand) {
  if (!isInPimpinanScope(item)) throw new DomainPreviewError("ORGANIZATION_SCOPE_DENIED", "Submission berada di luar Organization Scope Pimpinan.");
  if (item.periodState !== "OPEN") throw new DomainPreviewError("PERIOD_NOT_OPEN", "Periode telah ditutup. Aksi workflow tidak dapat dijalankan.");
  if (command.expectedVersion !== item.version) throw new DomainPreviewError("CONCURRENCY_CONFLICT", "Submission telah diproses pengguna lain. Muat ulang data sebelum melanjutkan.");
  if (!getReviewActions(item).includes(action)) {
    if (action === "REOPEN" && item.status === "VERIFIED" && !item.canReopen) throw new DomainPreviewError("AUTHORIZATION_DENIED", "Akun Pimpinan ini tidak memiliki capability re-open untuk submission tersebut.");
    throw new DomainPreviewError("WORKFLOW_TRANSITION_NOT_ALLOWED", "Aksi tidak diperbolehkan dari status submission saat ini.");
  }
  if ((action === "REQUEST_REVISION" || action === "REOPEN") && !command.reason?.trim()) throw new DomainPreviewError("VALIDATION_FAILED", "Alasan wajib diisi sebelum melanjutkan.");
  if (action === "VERIFY" && command.confirmation !== true) throw new DomainPreviewError("VALIDATION_FAILED", "Konfirmasi wajib diberikan untuk menetapkan data resmi.");
  if (action === "VERIFY" && item.completeness < 100) throw new DomainPreviewError("VALIDATION_FAILED", "Submission belum lengkap dan tidak dapat ditetapkan sebagai data resmi.");
}

const targetStatus: Record<ReviewAction, SubmissionStatus> = {
  START_REVIEW: "IN_REVIEW",
  REQUEST_REVISION: "REVISION_REQUESTED",
  VERIFY: "VERIFIED",
  REOPEN: "REVISION_REQUESTED",
};

export function applyPimpinanTransition(item: ReviewItem, action: ReviewAction, command: ReviewCommand): ReviewItem {
  assertPimpinanTransition(item, action, command);
  const occurredAt = new Date().toISOString();
  const toStatus = targetStatus[action];
  const event = {
    id: crypto.randomUUID(),
    action,
    fromStatus: item.status,
    toStatus,
    actor: "Arif Pratama",
    reason: command.reason?.trim() || command.note?.trim() || undefined,
    occurredAt,
  };
  const verified = action === "VERIFY";
  const reopened = action === "REOPEN";
  const officialRevisions = verified
    ? [...item.officialRevisions, { revisionNumber: item.revisionNumber, actual: item.actual, budgetRealization: item.budgetRealization, verifiedBy: "Arif Pratama", verifiedAt: occurredAt, status: "VERIFIED" as const }]
    : item.officialRevisions;

  return {
    ...item,
    status: toStatus,
    allowedActions: [],
    revisionNumber: reopened ? item.revisionNumber + 1 : item.revisionNumber,
    revisionReason: command.reason?.trim() || item.revisionReason,
    verifiedBy: verified ? "Arif Pratama" : reopened ? undefined : item.verifiedBy,
    verifiedAt: verified ? occurredAt : reopened ? undefined : item.verifiedAt,
    officialRevisions,
    version: item.version + 1,
    updatedAt: occurredAt,
    history: [...item.history, event],
  };
}

export function deviationLabel(direction: PerformanceDirection, favorable: boolean | null) {
  if (favorable === null) return "Belum dapat dinilai";
  if (direction === "LOWER_IS_BETTER") return favorable ? "Lebih rendah dari batas (baik)" : "Melebihi batas (perlu perhatian)";
  return favorable ? "Mencapai/melampaui target" : "Di bawah target";
}
