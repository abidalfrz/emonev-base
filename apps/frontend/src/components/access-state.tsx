"use client";

import { LockKey, SignIn } from "@phosphor-icons/react";
import Link from "next/link";

import { roleLabels, type Role } from "@/features/auth/domain";

export function AccessState({ kind, expectedRole = "SATKER", description }: { kind: "unauthorized" | "forbidden"; expectedRole?: Role; description?: string }) {
  const unauthorized = kind === "unauthorized";
  return <section className="grid min-h-[60vh] place-items-center p-6"><div className="surface-card max-w-md p-8 text-center"><span className="mx-auto grid size-12 place-items-center rounded-xl bg-primary-soft text-primary">{unauthorized ? <SignIn size={26} /> : <LockKey size={26} />}</span><p className="mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-primary">{unauthorized ? "401 · Sesi diperlukan" : "403 · Akses ditolak"}</p><h1 className="mt-2 text-xl font-bold text-foreground">{unauthorized ? "Silakan masuk kembali" : "Role tidak memiliki akses"}</h1><p className="mt-2 text-sm text-muted-foreground">{description ?? (unauthorized ? "Sesi tidak aktif atau telah berakhir." : `Halaman ini hanya tersedia untuk ${roleLabels[expectedRole]} dalam scope terkait.`)}</p><Link href="/login" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">{unauthorized ? "Masuk kembali" : "Kembali ke halaman login"}</Link></div></section>;
}
