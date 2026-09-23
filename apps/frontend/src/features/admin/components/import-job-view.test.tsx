import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ImportJob } from "../domain/types";
import { ImportStatusBadge } from "./import-job-view";

describe("ImportStatusBadge", () => {
  it("menjelaskan bahwa master data sudah melewati commit dan menunggu pengisian role lain", () => {
    const jobStatus: ImportJob["status"] = "AWAITING_APPROVAL";

    render(<ImportStatusBadge status={jobStatus} />);

    expect(screen.getByText("Menunggu pengisian dari Satker dan Pimpinan")).toBeInTheDocument();
  });
});
