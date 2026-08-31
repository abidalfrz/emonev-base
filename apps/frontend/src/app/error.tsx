"use client";

import { WarningCircle } from "@phosphor-icons/react";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <section className="surface-card max-w-md p-8 text-center">
        <WarningCircle aria-hidden="true" className="mx-auto mb-4 text-destructive" size={40} />
        <h1 className="text-xl font-bold">Halaman tidak dapat dimuat</h1>
        <p className="mt-2 text-muted-foreground">
          Terjadi kendala saat menyiapkan data preview. Silakan coba kembali.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 min-h-11 cursor-pointer rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-hover"
        >
          Coba lagi
        </button>
      </section>
    </main>
  );
}
