import { describe, expect, it } from "vitest";

import { submissionStatuses, submissionStatusLabels } from "./domain";

describe("submission workflow contract", () => {
  it("contains exactly the six baseline statuses", () => {
    expect(submissionStatuses).toEqual([
      "DRAFT",
      "SUBMITTED",
      "IN_REVIEW",
      "REVISION_REQUESTED",
      "RESUBMITTED",
      "VERIFIED",
    ]);
  });

  it("provides a visible label for every status", () => {
    for (const status of submissionStatuses) {
      expect(submissionStatusLabels[status]).toBeTruthy();
    }
  });
});
