import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
export function ReportsShell({ children }: { children: ReactNode }) { return <AppShell allowedRoles={["SATKER", "PIMPINAN", "ADMIN"]}>{children}</AppShell>; }
