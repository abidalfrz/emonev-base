import type { Role } from "@/features/auth/domain";
import { dashboardFixtures } from "@/features/dashboard/data/mock-dashboard";
import type { DashboardData } from "@/features/dashboard/types";

export interface DashboardService {
  getDashboard(role: Role): Promise<DashboardData>;
}

export const mockDashboardService: DashboardService = {
  async getDashboard(role) {
    return structuredClone(dashboardFixtures[role]);
  },
};
