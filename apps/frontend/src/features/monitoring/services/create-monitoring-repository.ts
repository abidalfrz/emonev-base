import { getApiMode } from "@/lib/api/runtime";
import { HttpMonitoringRepository } from "./http-monitoring-repository";
import { MockMonitoringRepository } from "./mock-monitoring-repository";
import type { MonitoringRepository } from "./monitoring-repository";

export function createMonitoringRepository(): MonitoringRepository {
  return getApiMode() === "http"
    ? new HttpMonitoringRepository(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080")
    : new MockMonitoringRepository();
}
