import type { ReactNode } from "react";
import { AdminProvider } from "@/features/admin/components/admin-provider";
import { AdminShell } from "@/features/admin/components/admin-shell";
export default function Layout({ children }: { children: ReactNode }) { return <AdminProvider><AdminShell>{children}</AdminShell></AdminProvider>; }
