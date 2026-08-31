import type { ReactNode } from "react";
import { MonitoringProvider } from "./monitoring-provider";
import { SatkerShell } from "./satker-shell";
export function SatkerWorkspaceLayout({ children }: { children: ReactNode }) { return <MonitoringProvider><SatkerShell>{children}</SatkerShell></MonitoringProvider>; }
