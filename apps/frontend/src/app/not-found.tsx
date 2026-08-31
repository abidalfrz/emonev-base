import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <section className="surface-card max-w-md p-8 text-center">
        <p className="text-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-xl font-bold">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-muted-foreground">
          Alamat yang Anda buka belum tersedia pada preview E-Monev.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-hover"
        >
          Kembali ke dashboard
        </Link>
      </section>
    </main>
  );
}
