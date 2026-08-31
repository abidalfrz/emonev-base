import type { ReactNode } from "react";
import { ReportsShell } from "@/features/reporting/components/reports-shell";
import { ReportingProvider } from "@/features/reporting/components/reporting-provider";
export default function Layout({ children }: { children: ReactNode }) { return <ReportingProvider><ReportsShell>{children}</ReportsShell></ReportingProvider>; }
