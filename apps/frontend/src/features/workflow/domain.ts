export const submissionStatuses = [
  "DRAFT",
  "SUBMITTED",
  "IN_REVIEW",
  "REVISION_REQUESTED",
  "RESUBMITTED",
  "VERIFIED",
] as const;

export type SubmissionStatus = (typeof submissionStatuses)[number];

export const submissionStatusLabels: Record<SubmissionStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  IN_REVIEW: "In Review",
  REVISION_REQUESTED: "Revision Requested",
  RESUBMITTED: "Resubmitted",
  VERIFIED: "Verified",
};
