import {
  submissionStatusLabels,
  type SubmissionStatus,
} from "@/features/workflow/domain";
import { cn } from "@/lib/cn";

const statusClasses: Record<SubmissionStatus, string> = {
  DRAFT: "status-draft",
  SUBMITTED: "status-submitted",
  IN_REVIEW: "status-in-review",
  REVISION_REQUESTED: "status-revision-requested",
  RESUBMITTED: "status-resubmitted",
  VERIFIED: "status-verified",
};

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  return (
    <span className={cn("status-badge", statusClasses[status])}>
      {submissionStatusLabels[status]}
    </span>
  );
}
