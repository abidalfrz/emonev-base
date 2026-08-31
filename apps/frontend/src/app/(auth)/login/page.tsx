"use client";

import { Buildings, Eye, EyeSlash, Info, SignIn } from "@phosphor-icons/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { homeForRole, roleLabels, type Role } from "@/features/auth/domain";
import { demoAccounts, usePreviewSession } from "@/features/auth/preview-session";


const demoRoles: Role[] = ["SATKER", "PIMPINAN", "ADMIN"];

export default function LoginPage() {
  const router = useRouter();
  const { login, role, status } = usePreviewSession();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "AUTHENTICATED" && role) {
      router.replace(homeForRole(role));
    }
  }, [role, router, status]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const result = await login({ identifier, password });

    setSubmitting(false);

    if (!result.ok || !result.role) {
      setError(result.message ?? "Login gagal.");
      return;
    }

    router.replace(homeForRole(result.role));
  }

  function fillDemoAccount(accountRole: Role) {
    setIdentifier(demoAccounts[accountRole].identifier);
    setPassword(demoAccounts[accountRole].password);
    setError("");
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,1fr)_520px]">
      <section className="relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Image
          fill
          priority
          alt=""
          className="object-cover"
          sizes="calc(100vw - 520px)"
          src="/images/bg-login.jpg"
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-slate-950/60"
        />
        <div className="relative z-10 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-primary">
            <Buildings aria-hidden="true" size={24} weight="fill" />
          </span>
          <div>
            <p className="text-lg font-bold">E-Monev</p>
            <p className="text-xs text-slate-300">Pemerintah Kota Nusantara</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-blue-300">
            Monitoring dan evaluasi terintegrasi
          </p>
          <h1 className="mt-4 text-4xl font-bold leading-tight">
            Selamat Datang pada Portal E-Monev Kota Nusantara.
          </h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-slate-300">
            Satu ruang kerja untuk Monitoring dan Evaluasi.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-white">
              <Buildings aria-hidden="true" size={22} weight="fill" />
            </span>
            <div>
              <p className="font-bold">E-Monev</p>
              <p className="text-xs text-muted-foreground">
                Pemerintah Kota Nusantara
              </p>
            </div>
          </div>

          <div className="mt-10 lg:mt-0">
            <p className="text-xs font-semibold uppercase tracking-[.12em] text-primary">
              Selamat datang
            </p>
            <h2 className="mt-2 text-2xl font-bold">Masuk ke akun Anda</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Gunakan akun yang diberikan instansi.
            </p>
          </div>

          <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-destructive"
                role="alert"
              >
                {error}
              </div>
            )}

            <label className="block">
              <span className="mb-2 block text-sm font-semibold">
                Email atau username
              </span>
              <input
                required
                autoComplete="username"
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3"
                placeholder="nama@instansi.go.id"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold">Password</span>
              <span className="relative block">
                <input
                  required
                  autoComplete="current-password"
                  className="min-h-11 w-full rounded-lg border border-border bg-card px-3 pr-12"
                  placeholder="Masukkan password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground"
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? (
                    <EyeSlash aria-hidden="true" size={20} />
                  ) : (
                    <Eye aria-hidden="true" size={20} />
                  )}
                </button>
              </span>
            </label>

            <div className="flex justify-end">
              <a
                className="text-sm font-semibold text-primary hover:underline"
                href="mailto:helpdesk@emonev.local?subject=Reset%20password"
              >
                Lupa password?
              </a>
            </div>

            <button
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              disabled={submitting}
              type="submit"
            >
              <SignIn aria-hidden="true" size={19} />
              {submitting ? "Memeriksa akun…" : "Masuk"}
            </button>
          </form>

          <details className="mt-6 rounded-xl border border-border bg-card p-4">
            <summary className="flex min-h-6 list-none items-center gap-2 text-sm font-semibold">
              <Info aria-hidden="true" className="text-primary" size={18} />
              Akun demo frontend
            </summary>
            <div className="mt-3 grid gap-2">
              {demoRoles.map((accountRole) => (
                <button
                  key={accountRole}
                  className="min-h-11 rounded-lg border border-border px-3 text-left text-xs hover:bg-muted"
                  type="button"
                  onClick={() => fillDemoAccount(accountRole)}
                >
                  <strong className="block">{roleLabels[accountRole]}</strong>
                  <span className="text-muted-foreground">
                    {demoAccounts[accountRole].identifier}
                  </span>
                </button>
              ))}
              <p className="text-[11px] text-muted-foreground">
                Password seluruh akun: <code>Demo123!</code>. Kredensial ini hanya
                untuk mock lokal.
              </p>
            </div>
          </details>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Butuh bantuan?{" "}
            <a
              className="font-semibold text-primary"
              href="https://arthamna.is-a.dev/"
            >
              Hubungi helpdesk E-Monev
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
