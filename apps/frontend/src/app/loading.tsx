export default function Loading() {
  return (
    <main className="min-h-screen bg-background p-4 md:p-8" aria-busy="true">
      <span className="sr-only">Memuat dashboard E-Monev</span>
      <div className="mx-auto max-w-7xl animate-pulse space-y-6">
        <div className="h-16 rounded-xl bg-muted" />
        <div className="h-32 rounded-xl bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-32 rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-80 rounded-xl bg-muted" />
      </div>
    </main>
  );
}
