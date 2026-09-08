import { getDeviation, isInPimpinanScope } from "./policy";
import type { OrganizationSummary, PimpinanDashboardSummary, ReviewItem } from "./types";

const average = (values: number[]) => values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0;
const weighted = (items: ReviewItem[], value: (item: ReviewItem) => number) => {
  const totalWeight = items.reduce((total, item) => total + item.budget, 0);
  return totalWeight ? items.reduce((total, item) => total + value(item) * item.budget, 0) / totalWeight : 0;
};

function performanceAchievement(item: ReviewItem) {
  if (item.target === null || item.target <= 0) return 0;
  const raw = item.performanceDirection === "LOWER_IS_BETTER"
    ? (item.actual <= 0 ? 120 : item.target / item.actual * 100)
    : item.actual / item.target * 100;
  return Math.min(120, raw);
}

export function buildPimpinanDashboard(items: ReviewItem[]): PimpinanDashboardSummary {
  const scoped = items.filter(isInPimpinanScope);
  const organizationMap = new Map<string, ReviewItem[]>();
  for (const item of scoped) organizationMap.set(item.organizationId, [...(organizationMap.get(item.organizationId) ?? []), item]);
  const organizations: OrganizationSummary[] = [...organizationMap.entries()].map(([id, organizationItems]) => {
    const budget = organizationItems.reduce((total, item) => total + item.budget, 0);
    return {
      id,
      name: organizationItems[0].organization,
      itemCount: organizationItems.length,
      pendingReview: organizationItems.filter((item) => item.status === "SUBMITTED" || item.status === "RESUBMITTED").length,
      verified: organizationItems.filter((item) => item.status === "VERIFIED").length,
      completeness: average(organizationItems.map((item) => item.completeness)),
      budget,
      financialProgress: budget ? organizationItems.reduce((total, item) => total + item.budgetRealization, 0) / budget * 100 : 0,
      performanceProgress: weighted(organizationItems, performanceAchievement),
      majorDeviationCount: organizationItems.filter((item) => item.severity === "CRITICAL" || getDeviation(item).favorable === false).length,
    };
  }).sort((a, b) => b.majorDeviationCount - a.majorDeviationCount || a.name.localeCompare(b.name, "id-ID"));
  const totalBudget = scoped.reduce((total, item) => total + item.budget, 0);
  return {
    totalBudget,
    financialProgress: totalBudget ? scoped.reduce((total, item) => total + item.budgetRealization, 0) / totalBudget * 100 : 0,
    performanceProgress: weighted(scoped, performanceAchievement),
    completeness: average(scoped.map((item) => item.completeness)),
    lateCount: scoped.filter((item) => new Date(item.dueAt) < new Date("2026-06-30T23:59:59.000Z") && !["VERIFIED"].includes(item.status)).length,
    criticalCount: scoped.filter((item) => item.severity === "CRITICAL").length,
    pendingReview: scoped.filter((item) => item.status === "SUBMITTED" || item.status === "RESUBMITTED").length,
    officialCount: scoped.filter((item) => item.status === "VERIFIED").length,
    organizations,
  };
}
