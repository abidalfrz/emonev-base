import type { Role } from "@/features/auth/domain";
import type { ReportFilter, ReportFormat, ReportJob, ReportSourceRow } from "../domain/types";
export interface ReportingState { rows: ReportSourceRow[]; jobs: ReportJob[]; }
export interface ReportingRepository { getState(): Promise<ReportingState>; generate(input: { role: Role; official: boolean; format: ReportFormat; filter: ReportFilter }): Promise<ReportingState>; }
