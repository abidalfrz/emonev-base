export default function MonitoringLoading() {
  return <div className="space-y-6" aria-label="Memuat monitoring"><div className="h-20 animate-pulse rounded-xl bg-slate-200" /><div className="grid gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-28 animate-pulse rounded-xl bg-slate-200" />)}</div><div className="h-96 animate-pulse rounded-xl bg-slate-200" /></div>;
}
