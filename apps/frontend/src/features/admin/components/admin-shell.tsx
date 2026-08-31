import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
export function AdminShell({ children }: { children: ReactNode }) { return <AppShell allowedRoles={["ADMIN"]}>{children}</AppShell>; }
