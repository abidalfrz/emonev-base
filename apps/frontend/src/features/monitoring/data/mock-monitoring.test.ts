import { describe, expect, it } from "vitest";

import { monitoringItems } from "./mock-monitoring";
import { submissionStatuses } from "@/features/workflow/domain";

describe("monitoring fixtures", () => {
  it("menjaga seluruh item dalam scope Satker Dinas Kesehatan", () => {
    expect(monitoringItems.every((item) => item.organization === "Dinas Kesehatan")).toBe(true);
  });

  it("hanya menggunakan status workflow baseline", () => {
    expect(monitoringItems.every((item) => submissionStatuses.includes(item.status))).toBe(true);
  });

  it("menggunakan UUID dan enum severity sesuai OpenAPI", () => {
    expect(monitoringItems.every((item) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(item.id))).toBe(true);
    expect(monitoringItems.every((item) => ["ON_TRACK", "WARNING", "CRITICAL"].includes(item.severity))).toBe(true);
  });
});
