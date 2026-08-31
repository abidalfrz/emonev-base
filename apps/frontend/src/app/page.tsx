"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { homeForRole } from "@/features/auth/domain";
import { usePreviewSession } from "@/features/auth/preview-session";

export default function HomePage() {
  const router = useRouter();
  const { role, status } = usePreviewSession();
  useEffect(() => {
    if (status === "AUTHENTICATED" && role) router.replace(homeForRole(role));
    if (status === "ANONYMOUS" || status === "EXPIRED") router.replace("/login");
  }, [role, router, status]);
  return <main className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground" role="status">Mengarahkan ke ruang kerja…</main>;
}
