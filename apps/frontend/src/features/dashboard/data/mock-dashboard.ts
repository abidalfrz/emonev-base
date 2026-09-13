import type { Role } from "@/features/auth/domain";
import type { DashboardData, DashboardTrendSeries, MonitoringRow, TrendPoint } from "@/features/dashboard/types";

const trend: TrendPoint[] = [
  { label: "Jan", target: 12, actual: 10 },
  { label: "Feb", target: 24, actual: 21 },
  { label: "Mar", target: 38, actual: 35 },
  { label: "Apr", target: 51, actual: 47 },
  { label: "Mei", target: 64, actual: 61 },
  { label: "Jun", target: 76, actual: 72 },
];

const satkerTrendSeries: DashboardTrendSeries[] = [
  {
    programId: null,
    programName: "Semua program",
    dimension: "PERFORMANCE",
    aggregationLabel: "Agregasi kinerja: weighted average sesuai bobot indikator yang valid.",
    summary: "Realisasi kinerja kumulatif mencapai 72% dari target 76% pada Juni, dengan deviasi -4 poin persentase.",
    points: trend,
  },
  {
    programId: "program-health-services",
    programName: "Program Pelayanan Kesehatan",
    dimension: "PERFORMANCE",
    aggregationLabel: "Agregasi kinerja program: weighted average sesuai bobot indikator yang valid.",
    summary: "Realisasi kinerja Program Pelayanan Kesehatan mencapai 78% dari target 82% pada Juni.",
    points: [
      { label: "Jan", target: 15, actual: 14 },
      { label: "Feb", target: 28, actual: 25 },
      { label: "Mar", target: 42, actual: 39 },
      { label: "Apr", target: 56, actual: 52 },
      { label: "Mei", target: 70, actual: 67 },
      { label: "Jun", target: 82, actual: 78 },
    ],
  },
  {
    programId: "program-disease-prevention",
    programName: "Program Pencegahan dan Pengendalian Penyakit",
    dimension: "PERFORMANCE",
    aggregationLabel: "Agregasi kinerja program: weighted average sesuai bobot indikator yang valid.",
    summary: "Realisasi kinerja Program Pencegahan dan Pengendalian Penyakit mencapai 70% dari target 74% pada Juni.",
    points: [
      { label: "Jan", target: 10, actual: 8 },
      { label: "Feb", target: 22, actual: 19 },
      { label: "Mar", target: 35, actual: 31 },
      { label: "Apr", target: 48, actual: 45 },
      { label: "Mei", target: 60, actual: 57 },
      { label: "Jun", target: 74, actual: 70 },
    ],
  },
  {
    programId: "program-health-resources",
    programName: "Program Sumber Daya Kesehatan",
    dimension: "PERFORMANCE",
    aggregationLabel: "Agregasi kinerja program: weighted average sesuai bobot indikator yang valid.",
    summary: "Realisasi kinerja Program Sumber Daya Kesehatan mencapai 75% dari target 76% pada Juni.",
    points: [
      { label: "Jan", target: 11, actual: 10 },
      { label: "Feb", target: 23, actual: 21 },
      { label: "Mar", target: 37, actual: 36 },
      { label: "Apr", target: 50, actual: 49 },
      { label: "Mei", target: 64, actual: 62 },
      { label: "Jun", target: 76, actual: 75 },
    ],
  },
  {
    programId: null,
    programName: "Semua program",
    dimension: "FINANCIAL",
    aggregationLabel: "Agregasi keuangan: total target nominal dan realisasi dibagi total pagu aktif.",
    summary: "Realisasi keuangan kumulatif mencapai 66% dari pagu, dibandingkan target penyerapan 70% pada Juni.",
    points: [
      { label: "Jan", target: 8, actual: 6 },
      { label: "Feb", target: 18, actual: 15 },
      { label: "Mar", target: 30, actual: 27 },
      { label: "Apr", target: 42, actual: 38 },
      { label: "Mei", target: 55, actual: 51 },
      { label: "Jun", target: 70, actual: 66 },
    ],
  },
  {
    programId: "program-health-services",
    programName: "Program Pelayanan Kesehatan",
    dimension: "FINANCIAL",
    aggregationLabel: "Agregasi keuangan program: realisasi dan target nominal terhadap pagu aktif program.",
    summary: "Realisasi keuangan Program Pelayanan Kesehatan mencapai 69% dari pagu, dibandingkan target 72% pada Juni.",
    points: [
      { label: "Jan", target: 9, actual: 7 },
      { label: "Feb", target: 20, actual: 17 },
      { label: "Mar", target: 32, actual: 29 },
      { label: "Apr", target: 45, actual: 42 },
      { label: "Mei", target: 58, actual: 55 },
      { label: "Jun", target: 72, actual: 69 },
    ],
  },
  {
    programId: "program-disease-prevention",
    programName: "Program Pencegahan dan Pengendalian Penyakit",
    dimension: "FINANCIAL",
    aggregationLabel: "Agregasi keuangan program: realisasi dan target nominal terhadap pagu aktif program.",
    summary: "Realisasi keuangan Program Pencegahan dan Pengendalian Penyakit mencapai 61% dari pagu, dibandingkan target 68% pada Juni.",
    points: [
      { label: "Jan", target: 7, actual: 5 },
      { label: "Feb", target: 16, actual: 13 },
      { label: "Mar", target: 28, actual: 24 },
      { label: "Apr", target: 40, actual: 35 },
      { label: "Mei", target: 53, actual: 47 },
      { label: "Jun", target: 68, actual: 61 },
    ],
  },
  {
    programId: "program-health-resources",
    programName: "Program Sumber Daya Kesehatan",
    dimension: "FINANCIAL",
    aggregationLabel: "Agregasi keuangan program: realisasi dan target nominal terhadap pagu aktif program.",
    summary: "Realisasi keuangan Program Sumber Daya Kesehatan mencapai 67% dari pagu, dibandingkan target 69% pada Juni.",
    points: [
      { label: "Jan", target: 8, actual: 7 },
      { label: "Feb", target: 17, actual: 16 },
      { label: "Mar", target: 29, actual: 28 },
      { label: "Apr", target: 41, actual: 39 },
      { label: "Mei", target: 54, actual: 52 },
      { label: "Jun", target: 69, actual: 67 },
    ],
  },
];

const fallbackTrendSeries = (summary: string): DashboardTrendSeries[] => [{
  programId: null,
  programName: "Semua program",
  dimension: "PERFORMANCE",
  aggregationLabel: "Agregasi kinerja mengikuti metode indikator yang dikonfigurasi.",
  summary,
  points: trend,
}];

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
    trendSeries: satkerTrendSeries,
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
    trendSeries: fallbackTrendSeries("Realisasi agregat berada 4 poin di bawah target Juni. Tujuh item memiliki severity tinggi dan memerlukan drill-down."),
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
    trendSeries: fallbackTrendSeries("Sebanyak 96% master data siap digunakan. Sembilan record memerlukan validasi sebelum periode berikutnya dibuka."),
    rows: rows.slice(0, 4),
    queueTitle: "Aktivitas data terbaru",
  },
};
