import { describe, expect, it } from "vitest";

import { roles } from "@/features/auth/domain";
import { mockDashboardService } from "./dashboard-service";

describe("mock dashboard service", () => {
  it.each(roles)("returns a dashboard scoped to %s", async (role) => {
    const dashboard = await mockDashboardService.getDashboard(role);

    expect(dashboard.role).toBe(role);
    expect(dashboard.metrics).toHaveLength(4);
    expect(dashboard.navigation[0]?.label).toBe("Dashboard");
  });

  it("returns an isolated clone", async () => {
    const first = await mockDashboardService.getDashboard("SATKER");
    first.metrics[0]!.value = "changed";

    const second = await mockDashboardService.getDashboard("SATKER");
    expect(second.metrics[0]?.value).not.toBe("changed");
  });
});
