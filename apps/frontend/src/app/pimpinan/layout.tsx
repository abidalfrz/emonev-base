import type { ReactNode } from "react";

import { PimpinanShell } from "@/features/review/components/pimpinan-shell";
import { ReviewProvider } from "@/features/review/components/review-provider";
import { PlanningProvider } from "@/features/planning/components/planning-provider";

export default function PimpinanLayout({ children }: { children: ReactNode }) {
  return (
    <ReviewProvider>
      <PlanningProvider>
        <PimpinanShell>{children}</PimpinanShell>
      </PlanningProvider>
    </ReviewProvider>
  );
}
