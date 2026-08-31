export function formatRupiah(value: number) { return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value); }
export function formatPercentage(value: number | null, maximumFractionDigits = 1) { return value === null ? "N/A" : `${new Intl.NumberFormat("id-ID", { maximumFractionDigits }).format(value)}%`; }
export function formatDateTime(value: string) { return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(value)); }
