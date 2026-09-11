"use client";

import { Bell, CheckCircle, Info, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef, useState, type FocusEvent } from "react";

import type { Role } from "@/features/auth/domain";
import { cn } from "@/lib/cn";

type NotificationTone = "info" | "warning" | "success";

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  href: string;
  tone: NotificationTone;
  unread?: boolean;
}

const notificationsByRole: Record<Role, NotificationItem[]> = {
  SATKER: [
    {
      id: "satker-revision",
      title: "Revisi laporan diminta",
      description: "Lengkapi bukti pendukung Peningkatan Kesehatan Ibu dan Anak.",
      time: "10 menit lalu",
      href: "/monitoring/MON-2026-044",
      tone: "warning",
      unread: true,
    },
    {
      id: "satker-verified",
      title: "Laporan telah diverifikasi",
      description: "Pengendalian Penyakit Menular kini menjadi data resmi.",
      time: "2 jam lalu",
      href: "/monitoring/MON-2026-047",
      tone: "success",
      unread: true,
    },
    {
      id: "satker-deadline",
      title: "Batas pelaporan mendekat",
      description: "Triwulan II ditutup dalam 5 hari.",
      time: "Kemarin",
      href: "/monitoring",
      tone: "info",
    },
  ],
  PIMPINAN: [
    {
      id: "pimpinan-review",
      title: "Submission baru menunggu review",
      description: "Dinas Kesehatan mengirim laporan Triwulan II.",
      time: "8 menit lalu",
      href: "/pimpinan/review/MON-2026-071",
      tone: "info",
      unread: true,
    },
    {
      id: "pimpinan-resubmitted",
      title: "Laporan dikirim ulang",
      description: "Perbaikan dari Dinas Sosial siap diperiksa.",
      time: "1 jam lalu",
      href: "/pimpinan/review",
      tone: "warning",
      unread: true,
    },
    {
      id: "pimpinan-threshold",
      title: "Deviasi Critical terdeteksi",
      description: "Satu kegiatan berada di bawah threshold aktif.",
      time: "Kemarin",
      href: "/pimpinan/organizations",
      tone: "warning",
    },
  ],
  ADMIN: [
    {
      id: "admin-import",
      title: "Impor master data selesai",
      description: "128 baris berhasil diproses tanpa kegagalan.",
      time: "15 menit lalu",
      href: "/admin/imports",
      tone: "success",
      unread: true,
    },
    {
      id: "admin-user",
      title: "Pengguna baru ditambahkan",
      description: "Satu akun Satker telah aktif untuk Dinas Pendidikan.",
      time: "3 jam lalu",
      href: "/admin/users",
      tone: "info",
      unread: true,
    },
    {
      id: "admin-period",
      title: "Periode pelaporan masih terbuka",
      description: "Triwulan II akan ditutup dalam 5 hari.",
      time: "Kemarin",
      href: "/admin/periods",
      tone: "warning",
    },
  ],
};

const toneStyles: Record<NotificationTone, string> = {
  info: "bg-blue-50 text-primary",
  warning: "bg-amber-50 text-warning",
  success: "bg-green-50 text-success",
};

const toneIcons = {
  info: Info,
  warning: WarningCircle,
  success: CheckCircle,
};

export function NotificationPopover({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const notifications = notificationsByRole[role];
  const unreadCount = notifications.filter((item) => item.unread).length;

  useEffect(() => {
    if (!open) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={handleBlur}
    >
      <button
        type="button"
        aria-label={`Notifikasi, ${unreadCount} belum dibaca`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="notification-popover"
        className="relative grid size-11 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
      >
        <Bell size={20} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-destructive ring-2 ring-card" aria-hidden="true" />
        )}
      </button>

      <section
        id="notification-popover"
        role="dialog"
        aria-label="Daftar notifikasi"
        className={cn(
          "fixed inset-x-4 top-[4.25rem] z-50 max-h-[calc(100dvh-5.25rem)] overflow-y-auto rounded-xl border border-border bg-card shadow-lg transition duration-150 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1 sm:w-[min(22rem,calc(100vw-2rem))] sm:origin-top-right",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">Notifikasi</h2>
          <span className="text-xs text-muted-foreground">{unreadCount} belum dibaca</span>
        </div>
        <ul className="divide-y divide-border">
          {notifications.map((notification) => {
            const ToneIcon = toneIcons[notification.tone];
            return (
              <li key={notification.id}>
                <Link
                  href={notification.href}
                  className="flex cursor-pointer gap-3 px-4 py-3 transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  onClick={() => setOpen(false)}
                >
                  <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg", toneStyles[notification.tone])}>
                    <ToneIcon size={17} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-2">
                      <span className="flex-1 text-sm font-semibold leading-5">{notification.title}</span>
                      {notification.unread && (
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Belum dibaca" />
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{notification.description}</span>
                    <time className="mt-1 block text-[11px] text-muted-foreground">{notification.time}</time>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-border px-4 py-2.5 text-center text-xs text-muted-foreground">
          Data notifikasi sementara untuk preview frontend
        </div>
      </section>
    </div>
  );
}
