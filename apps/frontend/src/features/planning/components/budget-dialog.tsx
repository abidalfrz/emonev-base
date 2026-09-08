"use client";

import { CurrencyCircleDollar, Info, WarningCircle } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";

import type {
  AdminBudget,
  AdminOrganization,
  BudgetCreateInput,
  FiscalYear,
  MasterRecord,
} from "@/features/admin/domain/types";

interface BudgetDialogProps {
  organizations: AdminOrganization[];
  fiscalYears: FiscalYear[];
  masterRecords: MasterRecord[];
  budgets: AdminBudget[];
  onClose(): void;
  onSubmit(input: BudgetCreateInput): Promise<void>;
}

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function BudgetDialog({
  organizations,
  fiscalYears,
  masterRecords,
  budgets,
  onClose,
  onSubmit,
}: BudgetDialogProps) {
  const activeFiscalYear = fiscalYears.find((year) => year.active) ?? fiscalYears[0];
  const [organizationId, setOrganizationId] = useState("");
  const [programId, setProgramId] = useState("");
  const [activityId, setActivityId] = useState("");
  const [subactivityId, setSubactivityId] = useState("");
  const [fiscalYearId, setFiscalYearId] = useState(activeFiscalYear?.id ?? "");
  const [fundingSourceId, setFundingSourceId] = useState("");
  const [amount, setAmount] = useState("");
  const [effectiveAt, setEffectiveAt] = useState(activeFiscalYear?.startDate ?? "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const opdOptions = organizations.filter(
    (organization) => organization.label === "OPD" && organization.status === "ACTIVE",
  );
  const programOptions = masterRecords.filter(
    (record) => record.kind === "PROGRAM"
      && record.organizationId === organizationId
      && record.status === "ACTIVE",
  );
  const activityOptions = masterRecords.filter(
    (record) => record.kind === "ACTIVITY"
      && record.organizationId === organizationId
      && record.parentId === programId
      && record.status === "ACTIVE",
  );
  const subactivityOptions = masterRecords.filter(
    (record) => record.kind === "SUBACTIVITY"
      && record.organizationId === organizationId
      && record.parentId === activityId
      && record.status === "ACTIVE",
  );
  const fundingSourceOptions = masterRecords.filter(
    (record) => record.kind === "FUNDING_SOURCE" && record.status === "ACTIVE",
  );
  const selectedFiscalYear = fiscalYears.find((year) => year.id === fiscalYearId);
  const numericAmount = Number(amount);
  const normalizedSubactivityId = subactivityId || null;
  const duplicateBudget = budgets.find(
    (budget) => budget.organizationId === organizationId
      && budget.fiscalYearId === fiscalYearId
      && budget.activityId === activityId
      && budget.subactivityId === normalizedSubactivityId,
  );

  function selectOrganization(nextOrganizationId: string) {
    setOrganizationId(nextOrganizationId);
    setProgramId("");
    setActivityId("");
    setSubactivityId("");
    setFormError(null);
  }

  function selectProgram(nextProgramId: string) {
    setProgramId(nextProgramId);
    setActivityId("");
    setSubactivityId("");
    setFormError(null);
  }

  function selectActivity(nextActivityId: string) {
    setActivityId(nextActivityId);
    setSubactivityId("");
    setFormError(null);
  }

  function selectFiscalYear(nextFiscalYearId: string) {
    const fiscalYear = fiscalYears.find((item) => item.id === nextFiscalYearId);
    setFiscalYearId(nextFiscalYearId);
    setEffectiveAt(fiscalYear?.startDate ?? "");
    setFormError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (duplicateBudget) {
      setFormError("Pagu tersebut sudah tersedia. Gunakan aksi Buat revisi pagu pada kartu yang ada.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSubmit({
        organizationId,
        fiscalYearId,
        activityId,
        subactivityId: normalizedSubactivityId,
        amount: numericAmount,
        currency: "IDR",
        fundingSourceId: fundingSourceId || null,
        effectiveAt,
        reason,
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Pagu awal gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-form-title"
      aria-describedby="budget-form-description"
      className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
    >
      <form onSubmit={submit} className="my-6 w-full max-w-2xl rounded-xl bg-card p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="rounded-lg bg-primary-soft p-2 text-primary">
            <CurrencyCircleDollar size={24} aria-hidden="true" />
          </span>
          <div>
            <h2 id="budget-form-title" className="text-lg font-bold">Tetapkan pagu awal</h2>
            <p id="budget-form-description" className="mt-1 text-sm text-muted-foreground">
              Pilih hierarki kegiatan dan simpan nominal pertama sebagai Budget Version 1.
            </p>
          </div>
        </div>

        {formError && (
          <div role="alert" className="mt-5 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-destructive">
            <WarningCircle size={19} weight="fill" className="shrink-0" aria-hidden="true" />
            {formError}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-semibold">
            OPD
            <select autoFocus required value={organizationId} onChange={(event) => selectOrganization(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal">
              <option value="">Pilih OPD</option>
              {opdOptions.map((organization) => <option key={organization.id} value={organization.id}>{organization.code} · {organization.name}</option>)}
            </select>
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Program
            <select required disabled={!organizationId} value={programId} onChange={(event) => selectProgram(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal disabled:cursor-not-allowed disabled:bg-muted">
              <option value="">Pilih program</option>
              {programOptions.map((program) => <option key={program.id} value={program.id}>{program.code} · {program.name}</option>)}
            </select>
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Kegiatan
            <select required disabled={!programId} value={activityId} onChange={(event) => selectActivity(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal disabled:cursor-not-allowed disabled:bg-muted">
              <option value="">Pilih kegiatan</option>
              {activityOptions.map((activity) => <option key={activity.id} value={activity.id}>{activity.code} · {activity.name}</option>)}
            </select>
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Subkegiatan <span className="font-normal text-muted-foreground">(opsional)</span>
            <select disabled={!activityId} value={subactivityId} onChange={(event) => setSubactivityId(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal disabled:cursor-not-allowed disabled:bg-muted">
              <option value="">Tanpa subkegiatan</option>
              {subactivityOptions.map((subactivity) => <option key={subactivity.id} value={subactivity.id}>{subactivity.code} · {subactivity.name}</option>)}
            </select>
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Tahun anggaran
            <select required value={fiscalYearId} onChange={(event) => selectFiscalYear(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal">
              <option value="">Pilih tahun anggaran</option>
              {fiscalYears.map((year) => <option key={year.id} value={year.id}>{year.year}{year.active ? " · aktif" : ""}</option>)}
            </select>
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Sumber dana <span className="font-normal text-muted-foreground">(opsional)</span>
            <select value={fundingSourceId} onChange={(event) => setFundingSourceId(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal">
              <option value="">Tanpa sumber dana</option>
              {fundingSourceOptions.map((source) => <option key={source.id} value={source.id}>{source.code} · {source.name}</option>)}
            </select>
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Pagu awal (Rp)
            <input required type="number" min="0" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal tabular-nums" />
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Berlaku mulai
            <input required type="date" min={selectedFiscalYear?.startDate} max={selectedFiscalYear?.endDate} value={effectiveAt} onChange={(event) => setEffectiveAt(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal" />
          </label>
        </div>

        <label className="mt-4 grid gap-1.5 text-sm font-semibold">
          Alasan penetapan
          <textarea required maxLength={1000} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className="rounded-lg border border-border bg-background p-3 font-normal" />
        </label>

        <div className="mt-4 flex gap-3 rounded-lg bg-muted p-4 text-sm">
          <Info size={20} className="shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-semibold">Ringkasan Budget Version 1</p>
            <p className="mt-1 text-muted-foreground">
              {Number.isFinite(numericAmount) && amount ? rupiah.format(numericAmount) : "Nominal belum diisi"} · Currency IDR. Perubahan setelah disimpan harus melalui revisi agar riwayat tetap utuh.
            </p>
            {duplicateBudget && <p className="mt-2 font-semibold text-destructive">Pagu dengan identitas ini sudah tersedia.</p>}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={saving} className="min-h-11 rounded-lg border border-border px-4 font-semibold hover:bg-muted disabled:opacity-60">Batal</button>
          <button type="submit" disabled={saving || Boolean(duplicateBudget)} className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? "Menyimpan…" : "Simpan pagu awal"}
          </button>
        </div>
      </form>
    </div>
  );
}
