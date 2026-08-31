import type { Role } from "@/features/auth/domain";
import type { DashboardData, MonitoringRow, TrendPoint } from "@/features/dashboard/types";

const trend: TrendPoint[] = [
  { label: "Jan", target: 12, actual: 10 },
  { label: "Feb", target: 24, actual: 21 },
  { label: "Mar", target: 38, actual: 35 },
  { label: "Apr", target: 51, actual: 47 },
  { label: "Mei", target: 64, actual: 61 },
  { label: "Jun", target: 76, actual: 72 },
];

const rows: MonitoringRow[] = [
  { id: "MON-2026-041", organization: "Dinas Kesehatan", activity: "Peningkatan Layanan Kesehatan Dasar", period: "Triwulan II", target: "76%", actual: "72%", completeness: 100, status: "SUBMITTED" },
  { id: "MON-2026-038", organization: "Dinas Pendidikan", activity: "Peningkatan Mutu Pendidikan Dasar", period: "Triwulan II", target: "68%", actual: "64%", completeness: 92, status: "IN_REVIEW" },
  { id: "MON-2026-033", organization: "Dinas PUPR", activity: "Pemeliharaan Jalan dan Jembatan", period: "Triwulan II", target: "62%", actual: "54%", completeness: 76, status: "REVISION_REQUESTED" },
  { id: "MON-2026-029", organization: "Dinas Sosial", activity: "Perlindungan dan Jaminan Sosial", period: "Triwulan II", target: "73%", actual: "74%", completeness: 100, status: "VERIFIED" },
  { id: "MON-2026-022", organization: "Bappeda", activity: "Koordinasi Perencanaan Pembangunan", period: "Triwulan II", target: "70%", actual: "67%", completeness: 84, status: "DRAFT" },
];

const sharedNavigation = [
  { label: "Dashboard", href: "/", icon: "home" as const },
];

export const dashboardFixtures: Record<Role, DashboardData> = {
  SATKER: {
    role: "SATKER",
    eyebrow: "Ruang kerja Satker",
    title: "Ringkasan pelaporan kinerja",
    description: "Pantau kelengkapan realisasi dan tindak lanjut laporan Dinas Kesehatan.",
    primaryAction: "Isi realisasi",
    navigation: [...sharedNavigation, { label: "Monitoring Saya", href: "/monitoring", icon: "monitoring" }, { label: "Riwayat Submission", href: "/submissions", icon: "audit" }, { label: "Laporan", href: "/reports", icon: "report" }],
    metrics: [
      { label: "Monitoring item", value: "24", helper: "Triwulan II", trend: "+3 periode ini", tone: "primary" },
      { label: "Perlu dilengkapi", value: "5", helper: "3 draft, 2 revisi", tone: "warning" },
      { label: "Sudah dikirim", value: "14", helper: "Menunggu review", trend: "58% dari total", tone: "primary" },
      { label: "Kelengkapan", value: "91%", helper: "Naik 6% dari TW I", trend: "Target 95%", tone: "success" },
    ],
    trend,
    trendSummary: "Realisasi kumulatif mencapai 72% dari target 76% pada Juni, dengan deviasi -4 poin persentase.",
    rows: rows.filter((row) => row.organization === "Dinas Kesehatan" || row.status === "DRAFT"),
    queueTitle: "Monitoring yang perlu ditindaklanjuti",
  },
  PIMPINAN: {
    role: "PIMPINAN",
    eyebrow: "Executive monitoring",
    title: "Kinerja pemerintah daerah",
    description: "Lihat deviasi, kelengkapan, dan antrean review seluruh OPD dalam satu tampilan.",
    primaryAction: "Buka antrean review",
    navigation: [...sharedNavigation, { label: "Antrean Review", href: "/pimpinan/review", icon: "review" }, { label: "Monitoring OPD", href: "/pimpinan/organizations", icon: "monitoring" }, { label: "Laporan Resmi", href: "/reports", icon: "report" }],
    metrics: [
      { label: "OPD terpantau", value: "18", helper: "Seluruh OPD aktif", trend: "100% tercakup", tone: "primary" },
      { label: "Perlu review", value: "12", helper: "8 baru, 4 resubmitted", tone: "warning" },
      { label: "Verified", value: "86", helper: "Periode berjalan", trend: "+14 minggu ini", tone: "success" },
      { label: "Deviasi tinggi", value: "7", helper: "Butuh perhatian", trend: "Turun dari 11", tone: "danger" },
    ],
    trend,
    trendSummary: "Realisasi agregat berada 4 poin di bawah target Juni. Tujuh item memiliki severity tinggi dan memerlukan drill-down.",
    rows,
    queueTitle: "Submission terbaru lintas OPD",
  },
  ADMIN: {
    role: "ADMIN",
    eyebrow: "Administrasi sistem",
    title: "Kesiapan data E-Monev",
    description: "Kelola referensi, pengguna, periode, target, dan kualitas data instansi.",
    primaryAction: "Kelola master data",
    navigation: [{ label: "Dashboard", href: "/admin", icon: "home" }, { label: "Master Data", href: "/admin/master-data", icon: "database" }, { label: "Pengguna & Akses", href: "/admin/users", icon: "users" }, { label: "Tahun & Periode", href: "/admin/periods", icon: "calendar" }, { label: "Import Data", href: "/admin/imports", icon: "report" }, { label: "Audit", href: "/admin/audit", icon: "audit" }],
    metrics: [
      { label: "Organization aktif", value: "18", helper: "1 instansi induk", tone: "primary" },
      { label: "Pengguna aktif", value: "64", helper: "3 role baseline", trend: "+5 bulan ini", tone: "primary" },
      { label: "Periode aktif", value: "TW II", helper: "Berakhir 30 Jun 2026", tone: "success" },
      { label: "Data perlu validasi", value: "9", helper: "Target dan mapping", tone: "warning" },
    ],
    trend,
    trendSummary: "Sebanyak 96% master data siap digunakan. Sembilan record memerlukan validasi sebelum periode berikutnya dibuka.",
    rows: rows.slice(0, 4),
    queueTitle: "Aktivitas data terbaru",
  },
};
