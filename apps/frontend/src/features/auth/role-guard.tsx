"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AccessState } from "@/components/access-state";
import type { Role } from "./domain";
import { usePreviewSession } from "./preview-session";

export function RoleGuard({ allowed, children }: { allowed: readonly Role[]; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { role, status } = usePreviewSession();
  useEffect(() => {
    if (status === "ANONYMOUS" || status === "EXPIRED") router.replace(`/login?returnTo=${encodeURIComponent(pathname)}`);
  }, [pathname, router, status]);
  if (status !== "AUTHENTICATED") return <div role="status" className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">Memeriksa sesi…</div>;
  if (!role || !allowed.includes(role)) return <AccessState kind="forbidden" expectedRole={allowed[0]} />;
  return children;
}
