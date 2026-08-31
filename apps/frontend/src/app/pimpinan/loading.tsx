export default function Loading() {
  return <div aria-label="Memuat ruang kerja Pimpinan" role="status" className="space-y-5"><div className="h-20 animate-pulse rounded-xl bg-muted" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-32 animate-pulse rounded-xl bg-muted" />)}</div><div className="h-80 animate-pulse rounded-xl bg-muted" /></div>;
}
