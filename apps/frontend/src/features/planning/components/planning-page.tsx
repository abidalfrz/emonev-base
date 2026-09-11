"use client";

import {
  CurrencyCircleDollar,
  Gauge,
  GitBranch,
  PencilSimple,
  Plus,
  Target,
  WarningCircle,
} from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";

import type {
  AdminBudget,
  AdminTarget,
} from "@/features/admin/domain/types";

import { BudgetDialog } from "./budget-dialog";
import { usePlanning } from "./planning-provider";
import { TargetDialog } from "./target-dialog";

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function PlanningPage() {
  const {
    state,
    loading,
    error,
    createBudget,
    createTarget,
    updateTarget,
    reviseBudget,
    saveThreshold,
  } = usePlanning();
  const [selectedTarget, setSelectedTarget] = useState<AdminTarget | null>(null);
  const [selectedBudget, setSelectedBudget] = useState<AdminBudget | null>(null);
  const [value, setValue] = useState(0);
  const [reason, setReason] = useState("");
  const [showTargetForm, setShowTargetForm] = useState(false);
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (loading) {
    return (
      <div aria-busy="true" className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!state) {
    return (
      <section className="surface-card p-6">
        <h1 className="text-xl font-bold">Data perencanaan tidak tersedia</h1>
        <p className="mt-2 text-muted-foreground">
          Muat ulang halaman untuk mencoba kembali.
        </p>
      </section>
    );
  }

  function openTarget(target: AdminTarget) {
    setSelectedTarget(target);
    setSelectedBudget(null);
    setValue(target.value);
    setReason("");
  }

  function openBudget(budget: AdminBudget) {
    setSelectedBudget(budget);
    setSelectedTarget(null);
    setValue(budget.versions.at(-1)?.amount ?? 0);
    setReason("");
  }

  async function submitTarget(event: FormEvent) {
    event.preventDefault();
    if (!selectedTarget) return;
    try {
      await updateTarget(
        selectedTarget.id,
        selectedTarget.version,
        value,
        reason,
      );
      setSelectedTarget(null);
    } catch {
      // Error ditampilkan oleh provider dan dialog tetap terbuka untuk koreksi.
    }
  }

  async function submitBudget(event: FormEvent) {
    event.preventDefault();
    if (!selectedBudget) return;
    try {
      await reviseBudget(
        selectedBudget.id,
        selectedBudget.versions.at(-1)?.versionNumber ?? 0,
        value,
        reason,
      );
      setSelectedBudget(null);
    } catch {
      // Error ditampilkan oleh provider dan dialog tetap terbuka untuk koreksi.
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
          Kewenangan Pimpinan
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Target, Anggaran & Threshold
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Tetapkan baseline kinerja, kelola versi pagu, dan atur batas severity
          dalam Organization Scope Pimpinan. Seluruh perubahan dicatat pada audit
          trail.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-destructive"
        >
          <WarningCircle aria-hidden="true" className="shrink-0" size={20} weight="fill" />
          {error}
        </div>
      )}

      {successMessage && (
        <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-success">
          {successMessage}
        </div>
      )}

      <section className="surface-card overflow-hidden" aria-labelledby="target-title">
        <div className="flex flex-col justify-between gap-4 border-b border-border p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Target aria-hidden="true" className="text-primary" size={21} />
            <div>
              <h2 id="target-title" className="font-bold">Target perencanaan</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Target Kinerja dan Keuangan disimpan terpisah menurut dimensi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              setShowTargetForm(true);
            }}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover"
          >
            <Plus size={18} aria-hidden="true" />
            Tambah target
          </button>
        </div>
        <div className="divide-y divide-border xl:hidden">
          {state.targets.map((target) => (
            <article key={target.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold">{target.indicator}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {target.activity} · {target.organization}
                  </p>
                </div>
                <span className="status-badge status-submitted shrink-0">
                  Versi {target.version}
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-muted p-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Target</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{target.value}%</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Dimensi</dt>
                  <dd className="mt-1 font-semibold">
                    {target.dimension === "PERFORMANCE" ? "Kinerja" : "Keuangan"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Cakupan</dt>
                  <dd className="mt-1 font-semibold">
                    {target.horizon === "ANNUAL" ? "Tahunan" : target.period}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Sifat nilai</dt>
                  <dd className="mt-1 font-semibold">
                    {target.valueType === "CUMULATIVE"
                      ? "Kumulatif"
                      : target.valueType === "PERIODIC"
                        ? "Periodik"
                        : "Tidak berlaku"}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => openTarget(target)}
                className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border px-3 font-semibold hover:bg-muted"
              >
                <PencilSimple aria-hidden="true" size={18} />
                Ubah target
              </button>
            </article>
          ))}
        </div>
        <div className="hidden overflow-x-auto xl:block">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-muted text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Organisasi & indikator</th>
                <th className="px-4 py-3">Cakupan</th>
                <th className="px-4 py-3">Dimensi</th>
                <th className="px-4 py-3">Sifat nilai</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Versi</th>
                <th aria-label="Aksi" className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {state.targets.map((target) => (
                <tr key={target.id}>
                  <td className="px-5 py-4">
                    <b>{target.indicator}</b>
                    <small className="block text-muted-foreground">
                      {target.activity} · {target.organization}
                    </small>
                  </td>
                  <td className="px-4 py-4">
                    {target.horizon === "ANNUAL" ? "Tahunan" : target.period}
                  </td>
                  <td className="px-4 py-4">
                    {target.dimension === "PERFORMANCE" ? "Kinerja" : "Keuangan"}
                  </td>
                  <td className="px-4 py-4">
                    {target.valueType === "CUMULATIVE" ? "Kumulatif" : target.valueType === "PERIODIC" ? "Periodik" : "Tidak berlaku"}
                  </td>
                  <td className="px-4 py-4 font-semibold tabular-nums">
                    {target.value}%
                  </td>
                  <td className="px-4 py-4">Versi {target.version}</td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => openTarget(target)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 font-semibold hover:bg-muted"
                    >
                      <PencilSimple aria-hidden="true" size={18} />
                      Ubah target
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="budget-title">
        <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 id="budget-title" className="text-lg font-semibold">Anggaran dan versi pagu</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Tetapkan pagu awal per Kegiatan atau Subkegiatan. Revisi selalu menambah versi baru.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              setShowBudgetForm(true);
            }}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover"
          >
            <Plus size={18} aria-hidden="true" />
            Tetapkan pagu
          </button>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {state.budgets.map((budget) => {
            const current = budget.versions.at(-1)!;
            return (
              <article key={budget.id} className="surface-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase text-muted-foreground">
                      {budget.organization} · {budget.fiscalYear} · {budget.fundingSource}
                    </span>
                    <h3 className="mt-1 font-bold">{budget.activity}</h3>
                    {budget.subactivity && (
                      <p className="mt-1 text-xs text-muted-foreground">Subkegiatan: {budget.subactivity}</p>
                    )}
                  </div>
                  <span className="status-badge status-submitted">
                    Versi {current.versionNumber}
                  </span>
                </div>
                <p className="mt-4 text-2xl font-bold tabular-nums">
                  {rupiah.format(current.amount)}
                </p>
                <ol className="mt-5 space-y-3 border-l border-border pl-4">
                  {[...budget.versions].reverse().map((version) => (
                    <li key={version.versionNumber}>
                      <p className="text-sm font-semibold">
                        Versi {version.versionNumber} · {rupiah.format(version.amount)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {version.reason} · efektif{" "}
                        {new Date(version.effectiveAt).toLocaleDateString("id-ID")}
                      </p>
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  onClick={() => openBudget(budget)}
                  className="mt-5 flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 font-semibold hover:bg-muted"
                >
                  <GitBranch aria-hidden="true" size={18} />
                  Buat revisi pagu
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <section className="surface-card p-5" aria-labelledby="threshold-title">
        <div className="mb-5 flex items-center gap-2">
          <Gauge aria-hidden="true" className="text-primary" size={21} />
          <div>
            <h2 id="threshold-title" className="font-bold">Threshold severity</h2>
            <p className="text-xs text-muted-foreground">
              Critical wajib lebih besar dari Warning. Perubahan berlaku pada
              perhitungan berikutnya dan tidak mengubah snapshot laporan resmi.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {state.thresholds.map((threshold) => (
            <form
              key={`${threshold.id}-${threshold.updatedAt}`}
              className="rounded-xl border border-border p-4"
              onSubmit={async (event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                try {
                  await saveThreshold(
                    threshold.id,
                    threshold.version,
                    Number(formData.get("warning")),
                    Number(formData.get("critical")),
                    String(formData.get("effectiveFrom")),
                    String(formData.get("reason")),
                  );
                } catch {
                  // Error ditampilkan oleh provider.
                }
              }}
            >
              <h3 className="font-bold">{threshold.dimension}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {threshold.organization} · Versi {threshold.version}
              </p>
              <label className="mt-3 grid gap-1 text-xs font-semibold">
                Warning gap
                <input
                  name="warning"
                  type="number"
                  min="0"
                  step="0.5"
                  defaultValue={threshold.warningGap}
                  className="min-h-11 rounded-lg border border-border px-3 text-sm font-normal"
                />
              </label>
              <label className="mt-3 grid gap-1 text-xs font-semibold">
                Critical gap
                <input
                  name="critical"
                  type="number"
                  min="0"
                  step="0.5"
                  defaultValue={threshold.criticalGap}
                  className="min-h-11 rounded-lg border border-border px-3 text-sm font-normal"
                />
              </label>
              <label className="mt-3 grid gap-1 text-xs font-semibold">
                Berlaku mulai
                <input
                  required
                  name="effectiveFrom"
                  type="date"
                  defaultValue={threshold.effectiveFrom}
                  className="min-h-11 rounded-lg border border-border px-3 text-sm font-normal"
                />
              </label>
              <label className="mt-3 grid gap-1 text-xs font-semibold">
                Alasan perubahan
                <textarea
                  required
                  minLength={10}
                  name="reason"
                  rows={3}
                  className="rounded-lg border border-border p-3 text-sm font-normal"
                />
              </label>
              <button className="mt-4 min-h-11 w-full rounded-lg bg-primary px-3 font-semibold text-white hover:bg-primary-hover">
                Simpan threshold
              </button>
            </form>
          ))}
        </div>
      </section>

      {(selectedTarget || selectedBudget) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="planning-dialog-title"
          className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/40 p-4"
        >
          <form
            onSubmit={selectedTarget ? submitTarget : submitBudget}
            className="w-full max-w-lg rounded-xl bg-card p-6 shadow-xl"
          >
            {selectedTarget ? (
              <Target aria-hidden="true" className="text-primary" size={28} />
            ) : (
              <CurrencyCircleDollar aria-hidden="true" className="text-primary" size={28} />
            )}
            <h2 id="planning-dialog-title" className="mt-2 text-lg font-bold">
              {selectedTarget
                ? `Ubah target · Versi ${selectedTarget.version + 1}`
                : `Revisi pagu · Versi ${(selectedBudget?.versions.at(-1)?.versionNumber ?? 0) + 1}`}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Nilai sebelumnya tetap tersimpan dan dapat ditelusuri melalui audit trail.
            </p>
            <label className="mt-5 grid gap-1.5 text-sm font-semibold">
              {selectedTarget ? "Target baru (%)" : "Pagu baru (Rp)"}
              <input
                autoFocus
                required
                min="0"
                step={selectedTarget ? "0.01" : "1"}
                type="number"
                value={value}
                onChange={(event) => setValue(Number(event.target.value))}
                className="min-h-11 rounded-lg border border-border px-3 font-normal"
              />
            </label>
            <label className="mt-4 grid gap-1.5 text-sm font-semibold">
              Alasan perubahan
              <textarea
                required
                minLength={10}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                className="rounded-lg border border-border p-3 font-normal"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedTarget(null);
                  setSelectedBudget(null);
                }}
                className="min-h-11 rounded-lg border border-border px-4 font-semibold hover:bg-muted"
              >
                Batal
              </button>
              <button className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover">
                Simpan versi baru
              </button>
            </div>
          </form>
        </div>
      )}

      {showTargetForm && (
        <TargetDialog
          organizations={state.organizations}
          fiscalYears={state.fiscalYears}
          periods={state.periods}
          masterRecords={state.masterRecords}
          budgets={state.budgets}
          onClose={() => setShowTargetForm(false)}
          onSubmit={async (input) => {
            await createTarget(input);
            setShowTargetForm(false);
            const dimensionLabel = input.dimension === "PERFORMANCE" ? "Kinerja" : "Keuangan";
            setSuccessMessage(`Target ${dimensionLabel} berhasil disimpan sebagai versi 1.`);
          }}
        />
      )}

      {showBudgetForm && (
        <BudgetDialog
          organizations={state.organizations}
          fiscalYears={state.fiscalYears}
          masterRecords={state.masterRecords}
          budgets={state.budgets}
          onClose={() => setShowBudgetForm(false)}
          onSubmit={async (input) => {
            await createBudget(input);
            setShowBudgetForm(false);
            setSuccessMessage("Pagu awal berhasil disimpan sebagai Pagu Versi 1.");
          }}
        />
      )}
    </div>
  );
}
