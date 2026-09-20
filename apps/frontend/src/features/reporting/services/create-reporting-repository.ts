import type { ReportingRepository } from "./reporting-repository";
import { MockReportingRepository } from "./mock-reporting-repository";
export function createReportingRepository(): ReportingRepository { return new MockReportingRepository(); }
