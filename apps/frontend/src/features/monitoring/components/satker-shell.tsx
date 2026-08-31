import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
export function SatkerShell({ children }: { children: ReactNode }) { return <AppShell allowedRoles={["SATKER"]}>{children}</AppShell>; }
