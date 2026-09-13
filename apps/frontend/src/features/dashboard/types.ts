import type { Role } from "@/features/auth/domain";
import type { SubmissionStatus } from "@/features/workflow/domain";

export interface NavigationItem {
  label: string;
  href: string;
  icon: "home" | "monitoring" | "review" | "report" | "users" | "database" | "calendar" | "audit";
}

export interface KpiMetric {
  label: string;
  value: string;
  helper: string;
  trend?: string;
  tone: "primary" | "success" | "warning" | "danger";
}

export interface TrendPoint {
  label: string;
  target: number;
  actual: number;
}

export type DashboardTrendDimension = "PERFORMANCE" | "FINANCIAL";

export interface DashboardTrendSeries {
  programId: string | null;
  programName: string;
  dimension: DashboardTrendDimension;
  aggregationLabel: string;
  summary: string;
  points: TrendPoint[];
}

export interface MonitoringRow {
  id: string;
  organization: string;
  activity: string;
  period: string;
  target: string;
  actual: string;
  completeness: number;
  status: SubmissionStatus;
}

export interface DashboardData {
  role: Role;
  eyebrow: string;
  title: string;
  description: string;
  primaryAction: string;
  navigation: NavigationItem[];
  metrics: KpiMetric[];
  trendSeries: DashboardTrendSeries[];
  rows: MonitoringRow[];
  queueTitle: string;
}
