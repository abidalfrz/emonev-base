import type { ReportingRepository } from "./reporting-repository";
import { MockReportingRepository } from "./mock-reporting-repository";
export function createReportingRepository(): ReportingRepository { if (process.env.NEXT_PUBLIC_API_MODE === "http") throw new Error("HTTP reporting adapter diaktifkan pada Phase 9 setelah generator laporan tersedia."); return new MockReportingRepository(); }
