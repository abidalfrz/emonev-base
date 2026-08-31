import type { ReactNode } from "react";

import { PimpinanShell } from "@/features/review/components/pimpinan-shell";
import { ReviewProvider } from "@/features/review/components/review-provider";

export default function PimpinanLayout({ children }: { children: ReactNode }) {
  return <ReviewProvider><PimpinanShell>{children}</PimpinanShell></ReviewProvider>;
}
