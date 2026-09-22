"use client";

import { Info, Target, WarningCircle } from "@phosphor-icons/react";
import { useMemo, useState, type FormEvent } from "react";

import type {
  AdminBudget,
  AdminOrganization,
  AdminPeriod,
  FiscalYear,
  MasterRecord,
  TargetCreateInput,
} from "@/features/admin/domain/types";

type Dimension = TargetCreateInput["dimension"];
type TargetHorizon = TargetCreateInput["horizon"];

interface TargetDialogProps {
  organizations: AdminOrganization[];
  fiscalYears: FiscalYear[];
  periods: AdminPeriod[];
  masterRecords: MasterRecord[];
  budgets: AdminBudget[];
  onClose(): void;
  onSubmit(input: TargetCreateInput): Promise<void>;
}

const dimensionLabels: Record<Dimension, string> = {
  PERFORMANCE: "Kinerja",
  FINANCIAL: "Keuangan",
};

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function TargetDialog({
  organizations,
  fiscalYears,
  periods,
  masterRecords,
  budgets,
  onClose,
  onSubmit,
}: TargetDialogProps) {
  const activeFiscalYear = fiscalYears.find((year) => year.active) ?? fiscalYears[0];
  const [organizationId, setOrganizationId] = useState("");
  const [activityId, setActivityId] = useState("");
  const [dimension, setDimension] = useState<Dimension>("PERFORMANCE");
  const [indicatorId, setIndicatorId] = useState("");
  const [horizon, setHorizon] = useState<TargetHorizon>("PERIOD");
  const [periodId, setPeriodId] = useState("");
  const [valueType, setValueType] = useState<"PERIODIC" | "CUMULATIVE">("CUMULATIVE");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const opdOptions = organizations.filter(
    (organization) => organization.label === "OPD" && organization.status === "ACTIVE",
  );
  const activityOptions = masterRecords.filter(
    (record) => record.kind === "ACTIVITY"
      && record.organizationId === organizationId
      && record.status === "ACTIVE",
  );
  const subactivityIds = useMemo(
    () => new Set(masterRecords.filter(
      (record) => record.kind === "SUBACTIVITY"
        && record.parentId === activityId
        && record.organizationId === organizationId,
    ).map((record) => record.id)),
    [activityId, masterRecords, organizationId],
  );
  const measureIds = useMemo(
    () => new Set(masterRecords.filter(
      (record) => record.kind === "MEASURE"
        && Boolean(record.parentId && subactivityIds.has(record.parentId)),
    ).map((record) => record.id)),
    [masterRecords, subactivityIds],
  );
  const indicatorOptions = masterRecords.filter(
    (record) => record.kind === "INDICATOR"
      && record.dimension === dimension
      && record.organizationId === organizationId
      && Boolean(record.parentId && (measureIds.has(record.parentId) || subactivityIds.has(record.parentId)))
      && record.status === "ACTIVE",
  );
  const periodOptions = periods.filter(
    (period) => period.fiscalYearId === activeFiscalYear?.id,
  );
  const selectedOrganization = opdOptions.find((item) => item.id === organizationId);
  const selectedActivity = activityOptions.find((item) => item.id === activityId);
  const selectedIndicator = indicatorOptions.find((item) => item.id === indicatorId);
  const activeBudget = budgets.find(
    (budget) => budget.organization === selectedOrganization?.name
      && budget.activity === selectedActivity?.name,
  ) ?? budgets.find((budget) => budget.organization === selectedOrganization?.name);
  const activeBudgetAmount = activeBudget?.versions.at(-1)?.amount;
  const numericValue = Number(value);
  const equivalentAmount = activeBudgetAmount && Number.isFinite(numericValue)
    ? activeBudgetAmount * numericValue / 100
    : null;
  const unit = selectedIndicator?.unit ?? (dimension === "FINANCIAL" ? "%" : "nilai");

  function selectOrganization(nextOrganizationId: string) {
    setOrganizationId(nextOrganizationId);
    setActivityId("");
    setIndicatorId("");
    setFormError(null);
  }

  function selectActivity(nextActivityId: string) {
    setActivityId(nextActivityId);
    setIndicatorId("");
    setFormError(null);
  }

  function selectDimension(nextDimension: Dimension) {
    setDimension(nextDimension);
    setIndicatorId("");
    setFormError(null);
  }

  function selectHorizon(nextHorizon: TargetHorizon) {
    setHorizon(nextHorizon);
    if (nextHorizon === "ANNUAL") setPeriodId("");
    setFormError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!activeFiscalYear) {
      setFormError("Tahun anggaran aktif belum tersedia.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSubmit({
        organizationId,
        activityId,
        indicatorId,
        fiscalYearId: activeFiscalYear.id,
        horizon,
        periodId: horizon === "PERIOD" ? periodId : null,
        dimension,
        valueType: horizon === "PERIOD" ? valueType : null,
        value: numericValue,
      });
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : "Target gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-form-title"
      aria-describedby="target-form-description"
      className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
    >
      <form onSubmit={submit} className="my-6 w-full max-w-2xl rounded-xl bg-card p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="rounded-lg bg-primary-soft p-2 text-primary">
            <Target size={24} aria-hidden="true" />
          </span>
          <div>
            <h2 id="target-form-title" className="text-lg font-bold">Tambah target</h2>
            <p id="target-form-description" className="mt-1 text-sm text-muted-foreground">
              Tetapkan target Kinerja atau Keuangan sesuai scope Pimpinan.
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
            Kegiatan
            <select required disabled={!organizationId} value={activityId} onChange={(event) => selectActivity(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal disabled:cursor-not-allowed disabled:bg-muted">
              <option value="">Pilih kegiatan</option>
              {activityOptions.map((activity) => <option key={activity.id} value={activity.id}>{activity.code} · {activity.name}</option>)}
            </select>
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Dimensi
            <select required value={dimension} onChange={(event) => selectDimension(event.target.value as Dimension)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal">
              {Object.entries(dimensionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Indikator {dimensionLabels[dimension].toLowerCase()}
            <select required disabled={!activityId} value={indicatorId} onChange={(event) => setIndicatorId(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal disabled:cursor-not-allowed disabled:bg-muted">
              <option value="">Pilih indikator</option>
              {indicatorOptions.map((indicator) => <option key={indicator.id} value={indicator.id}>{indicator.code} · {indicator.name}</option>)}
            </select>
            {activityId && indicatorOptions.length === 0 && (
              <small className="font-normal text-destructive">Kegiatan ini belum mempunyai indikator berdimensi {dimensionLabels[dimension]}.</small>
            )}
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Tahun anggaran
            <input readOnly value={activeFiscalYear?.year ?? "Belum tersedia"} className="min-h-11 rounded-lg border border-border bg-muted px-3 font-normal" />
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Cakupan target
            <select required value={horizon} onChange={(event) => selectHorizon(event.target.value as TargetHorizon)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal">
              <option value="ANNUAL">Tahunan</option>
              <option value="PERIOD">Per periode</option>
            </select>
          </label>

          {horizon === "PERIOD" && (
            <>
              <label className="grid gap-1.5 text-sm font-semibold">
                Periode
                <select required value={periodId} onChange={(event) => setPeriodId(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal">
                  <option value="">Pilih periode</option>
                  {periodOptions.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-semibold">
                Sifat nilai
                <select required value={valueType} onChange={(event) => setValueType(event.target.value as "PERIODIC" | "CUMULATIVE")} className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal">
                  <option value="CUMULATIVE">Kumulatif</option>
                  <option value="PERIODIC">Periodik</option>
                </select>
              </label>
            </>
          )}
        </div>

        <div className="mt-4 grid gap-1.5 text-sm font-semibold">
          <label htmlFor="target-value">Nilai target</label>
          <span className="flex min-h-11 overflow-hidden rounded-lg border border-border bg-background">
            <input id="target-value" required type="number" min="0" max={dimension === "FINANCIAL" ? "100" : undefined} step="0.01" value={value} onChange={(event) => setValue(event.target.value)} className="min-w-0 flex-1 px-3 font-normal outline-none" />
            <span className="grid place-items-center border-l border-border bg-muted px-3 font-normal">{unit}</span>
          </span>
        </div>

        <div className="mt-4 flex gap-3 rounded-lg bg-muted p-4 text-sm">
          <Info size={20} className="shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-semibold">Ringkasan target</p>
            {dimension === "FINANCIAL" ? (
              activeBudgetAmount ? <p className="mt-1 text-muted-foreground">Pagu aktif {rupiah.format(activeBudgetAmount)}. Target {value || "0"}% setara sekitar {rupiah.format(equivalentAmount ?? 0)}.</p>
                : <p className="mt-1 text-muted-foreground">Pagu aktif belum tersedia. Target tetap disimpan sebagai persentase penyerapan.</p>
            ) : (
              <p className="mt-1 text-muted-foreground">Target {dimensionLabels[dimension]} disimpan dalam satuan indikator: {unit}.</p>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={saving} className="min-h-11 rounded-lg border border-border px-4 font-semibold hover:bg-muted disabled:opacity-60">Batal</button>
          <button type="submit" disabled={saving || !activeFiscalYear} className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? "Menyimpan…" : "Simpan target"}
          </button>
        </div>
      </form>
    </div>
  );
}
