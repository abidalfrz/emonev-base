"use client";
import { ArrowRight, Buildings, CalendarDots, FileArrowUp, ListBullets, Users } from "@phosphor-icons/react";
import Link from "next/link";
import { AdminPage } from "@/features/admin/components/admin-page-state";
import { useAdmin } from "@/features/admin/components/admin-provider";

export default function Page() {
  const { state } = useAdmin();
  return <AdminPage title="Ringkasan Admin" description="Kelola konfigurasi teknis, data referensi, serta jejak audit. Admin tidak dapat mengubah target, pagu, threshold, realisasi, atau memverifikasi laporan.">
    {state && <><section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
      { label: "Organisasi aktif", value: state.organizations.filter((x) => x.status === "ACTIVE").length, Icon: Buildings, href: "/admin/organizations" },
      { label: "Pengguna aktif", value: state.users.filter((x) => x.status === "ACTIVE").length, Icon: Users, href: "/admin/users" },
      { label: "Periode terbuka", value: state.periods.filter((x) => x.state === "OPEN").length, Icon: CalendarDots, href: "/admin/periods" },
      { label: "Impor menunggu", value: state.imports.filter((x) => x.status === "READY_FOR_PREVIEW").length, Icon: FileArrowUp, href: "/admin/imports" },
    ].map(({ label, value, Icon, href }) => <Link key={label} href={href} className="surface-card p-5 hover:border-slate-300"><span className="flex items-center justify-between text-sm text-muted-foreground">{label}<Icon size={21} className="text-primary" /></span><strong className="mt-3 block text-3xl tabular-nums">{value}</strong></Link>)}</section>
    <section className="grid gap-6 xl:grid-cols-[1.4fr_1fr]"><div className="surface-card overflow-hidden"><div className="border-b border-border p-5"><h2 className="font-bold">Aktivitas konfigurasi terbaru</h2><p className="mt-1 text-xs text-muted-foreground">Audit append-only; tidak tersedia aksi ubah atau hapus.</p></div><ul className="divide-y divide-border">{state.auditEvents.slice(0, 5).map((event) => <li key={event.id} className="flex gap-3 p-4"><ListBullets size={19} className="mt-0.5 shrink-0 text-primary" /><div className="min-w-0"><p className="text-sm font-semibold">{event.action} · {event.entityType}</p><p className="truncate text-xs text-muted-foreground">{event.actor} · {new Date(event.occurredAt).toLocaleString("id-ID")}</p></div></li>)}</ul><Link href="/admin/audit" className="flex min-h-11 items-center gap-2 border-t border-border px-5 text-sm font-semibold text-primary">Lihat seluruh audit <ArrowRight size={16} /></Link></div><div className="surface-card p-5"><h2 className="font-bold">Cakupan konfigurasi</h2><dl className="mt-4 space-y-4 text-sm"><div><dt className="text-muted-foreground">Instansi induk</dt><dd className="font-semibold">{state.institution.agencyName}</dd></div><div><dt className="text-muted-foreground">Tahun anggaran aktif</dt><dd className="font-semibold">{state.fiscalYears.find((x) => x.active)?.year ?? "—"}</dd></div><div><dt className="text-muted-foreground">Versi profil</dt><dd className="font-semibold">v{state.institution.version}</dd></div></dl></div></section></>}
  </AdminPage>;
}
