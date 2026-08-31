import type { ReactNode } from "react";

import { SatkerWorkspaceLayout } from "@/features/monitoring/components/satker-workspace-layout";

export default function MonitoringLayout({ children }: { children: ReactNode }) {
  return <SatkerWorkspaceLayout>{children}</SatkerWorkspaceLayout>;
}
