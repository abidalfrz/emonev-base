import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
export function PimpinanShell({ children }: { children: ReactNode }) { return <AppShell allowedRoles={["PIMPINAN"]}>{children}</AppShell>; }
