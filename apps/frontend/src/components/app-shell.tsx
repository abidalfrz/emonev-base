"use client";

import {
  Archive, ArrowsLeftRight, Buildings, CalendarDots, CaretDown, ChartBar, ChartLineUp,
  ClockCounterClockwise, FileArrowUp, FileText, House, List, ListBullets,
  ListChecks, ShieldCheck, SlidersHorizontal, TreeStructure, UserList, X,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { homeForRole, roleLabels, type Role } from "@/features/auth/domain";
import { RoleGuard } from "@/features/auth/role-guard";
import { usePreviewSession } from "@/features/auth/preview-session";
import { cn } from "@/lib/cn";
import { NotificationPopover } from "@/components/notification-popover";

interface NavItem { label: string; href: string; icon: Icon; }
interface ShellConfig { label: string; navigation: NavItem[]; scope: string; }

const shellConfig: Record<Role, ShellConfig> = {
  SATKER: {
    label: "Ruang kerja Satker",
    scope: "Dinas Kesehatan · 2026 · Triwulan II",
    navigation: [
      { label: "Dashboard", href: "/satker", icon: House },
      { label: "Monitoring Saya", href: "/monitoring", icon: ChartLineUp },
      { label: "Checklist Saya", href: "/satker/checklists", icon: ListChecks },
      { label: "Impor Excel", href: "/satker/imports", icon: FileArrowUp },
      { label: "Riwayat Submission", href: "/submissions", icon: ClockCounterClockwise },
      { label: "Laporan", href: "/reports", icon: FileText },
    ],
  },
  PIMPINAN: {
    label: "Ruang kerja Pimpinan",
    scope: "Seluruh OPD · 2026 · Triwulan II",
    navigation: [
      { label: "Dashboard", href: "/pimpinan", icon: House },
      { label: "Antrean Review", href: "/pimpinan/review", icon: ListChecks },
      { label: "Checklist Monitoring", href: "/pimpinan/checklists", icon: ListChecks },
      { label: "Impor Excel", href: "/pimpinan/imports", icon: FileArrowUp },
      { label: "Monitoring OPD", href: "/pimpinan/organizations", icon: ChartBar },
      { label: "Target & Anggaran", href: "/pimpinan/planning", icon: SlidersHorizontal },
      { label: "Pergeseran Anggaran", href: "/pimpinan/budget-transfers", icon: ArrowsLeftRight },
      { label: "Laporan Resmi", href: "/reports", icon: FileText },
    ],
  },
  ADMIN: {
    label: "Ruang kerja Admin",
    scope: "Administrasi Instansi · 2026",
    navigation: [
      { label: "Ringkasan Admin", href: "/admin", icon: House },
      { label: "Profil Instansi", href: "/admin/institution", icon: Buildings },
      { label: "Organisasi", href: "/admin/organizations", icon: TreeStructure },
      { label: "Pengguna & Role", href: "/admin/users", icon: UserList },
      { label: "Tahun & Periode", href: "/admin/periods", icon: CalendarDots },
      { label: "Master Data", href: "/admin/master-data", icon: Archive },
      { label: "Impor Data", href: "/admin/imports", icon: FileArrowUp },
      { label: "Audit Trail", href: "/admin/audit", icon: ListBullets },
      { label: "Laporan", href: "/reports", icon: FileText },
    ],
  },
};

function ShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { role, user, logout } = usePreviewSession();
  if (!role || !user) return null;
  const config = shellConfig[role];

  const handleLogout = () => { logout(); router.replace("/login"); };
  return <div className="min-h-screen bg-background">
    <a href="#main-content" className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-lg bg-primary px-4 py-2 font-semibold text-white focus:translate-y-0">Lewati ke konten utama</a>
    <button type="button" aria-label="Tutup navigasi" className={cn("fixed inset-0 z-40 bg-slate-950/40 transition-opacity lg:hidden", sidebarOpen ? "visible opacity-100" : "invisible opacity-0")} onClick={() => setSidebarOpen(false)} />
    <aside aria-label={`Navigasi ${roleLabels[role]}`} className={cn("fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-card transition-transform lg:visible lg:translate-x-0", sidebarOpen ? "visible translate-x-0" : "invisible -translate-x-full")}>
      <div className="flex h-[72px] items-center justify-between border-b border-border px-5">
        <Link href={homeForRole(role)} className="flex items-center gap-3" onClick={() => setSidebarOpen(false)}><span className="grid size-10 place-items-center rounded-xl bg-primary text-white"><Buildings size={23} weight="fill" aria-hidden="true" /></span><span><span className="block text-base font-bold">E-Monev</span><span className="block text-[11px] text-muted-foreground">Pemerintah Kota Nusantara</span></span></Link>
        <button type="button" aria-label="Tutup menu" className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden" onClick={() => setSidebarOpen(false)}><X size={21} /></button>
      </div>
      <p className="px-6 pb-2 pt-5 text-[11px] font-semibold uppercase tracking-[.12em] text-muted-foreground">{config.label}</p>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">{config.navigation.map(({ label, href, icon: NavIcon }) => { const active = href === homeForRole(role) ? pathname === href : pathname.startsWith(href); return <Link key={href} href={href} onClick={() => setSidebarOpen(false)} aria-current={active ? "page" : undefined} className={cn("flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium", active ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}><NavIcon size={20} weight={active ? "fill" : "regular"} aria-hidden="true" />{label}</Link>; })}</nav>
      <div className="border-t border-border p-4"><div className="rounded-xl bg-muted p-3 text-xs"><span className="flex items-center gap-2 font-semibold"><ShieldCheck size={17} className="text-success" />Scope aktif</span><p className="mt-1 text-muted-foreground">{config.scope}</p></div></div>
    </aside>
    <div className="lg:pl-72">
      <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
        <button type="button" aria-label="Buka menu" className="grid size-11 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-muted lg:hidden" onClick={() => setSidebarOpen(true)}><List size={22} /></button>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-xs text-muted-foreground 2xl:inline">{config.scope}</span>
          <NotificationPopover role={role} />
          <details className="group relative"><summary className="flex min-h-11 list-none items-center gap-2 rounded-lg px-1.5 hover:bg-muted"><span className="grid size-9 place-items-center rounded-full bg-slate-800 text-xs font-semibold text-white">{user.initials}</span><span className="hidden text-left xl:block"><span className="block text-xs font-semibold">{user.name}</span><span className="block text-[11px] text-muted-foreground">{roleLabels[role]}</span></span><CaretDown size={14} className="text-muted-foreground" /></summary><div className="absolute right-0 top-12 w-56 rounded-xl border border-border bg-card p-2 shadow-lg"><div className="border-b border-border px-2 pb-2 pt-1"><p className="text-xs font-semibold">{user.name}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{user.organization}</p></div><button type="button" onClick={handleLogout} className="mt-1 min-h-11 w-full rounded-lg px-2 text-left text-sm font-semibold text-destructive hover:bg-red-50">Keluar</button></div></details>
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  </div>;
}

export function AppShell({ children, allowedRoles }: { children: ReactNode; allowedRoles: readonly Role[] }) {
  return <RoleGuard allowed={allowedRoles}><ShellContent>{children}</ShellContent></RoleGuard>;
}
