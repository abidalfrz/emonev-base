"use client";
import type { ReactNode } from "react";
import { WarningCircle } from "@phosphor-icons/react";
import { useAdmin } from "./admin-provider";

export function AdminPage({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  const { state, loading, error } = useAdmin();
  if (loading) return <div className="space-y-4" aria-busy="true"><div className="h-8 w-64 animate-pulse rounded bg-muted" /><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  if (!state) return <section className="surface-card p-6"><h1 className="text-xl font-bold">Data Admin tidak tersedia</h1><p className="mt-2 text-muted-foreground">Muat ulang halaman untuk mencoba kembali.</p></section>;
  return <div className="space-y-6"><header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><h1 className="text-2xl font-bold tracking-tight">{title}</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p></div>{action}</header>{error && <div role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-destructive"><WarningCircle size={20} weight="fill" className="shrink-0" />{error}</div>}{children}</div>;
}
