"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle, FileText, FloppyDisk, PaperPlaneTilt, Trash, UploadSimple, WarningCircle, XCircle } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";
import { useRouter } from "next/navigation";
import Link from "next/link";

import type { MonitoringChecklist, MonitoringChecklistItem } from "@/features/checklists/domain/types";
import { checklistApi } from "@/features/checklists/services/checklist-api";
import { getCompleteness, getCompletenessChecks, getEffectiveSeverity, isCauseRequired, isFollowUpRequired } from "../domain/policy";
import type { EvidenceFile, MonitoringItem, ProcurementPackage, RealizationDraftRequest } from "../domain/types";
import { createRealizationSchema, type RealizationFormValues } from "../domain/realization-schema";
import { useMonitoring } from "./monitoring-provider";

const fieldLabels: Record<keyof RealizationFormValues, string> = { periodicActual: "Realisasi periodik", cumulativeActual: "Realisasi kumulatif", budgetRealization: "Realisasi anggaran", narrative: "Narasi capaian", cause: "Penyebab deviasi", followUp: "Tindak lanjut" };
const formatRupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

export function RealizationForm({ item }: { item: MonitoringItem }) {
  const router = useRouter();
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [assignment, setAssignment] = useState<{ checklist: MonitoringChecklist; item: MonitoringChecklistItem } | null>(null);
  const { saveDraft, transition, addEvidence, removeEvidence } = useMonitoring();
  const { register, getValues, handleSubmit, reset, control, formState: { errors, isDirty } } = useForm<RealizationFormValues>({ resolver: zodResolver(createRealizationSchema(item.budget)), defaultValues: { periodicActual: item.periodicActual, cumulativeActual: item.actual, budgetRealization: item.budgetRealization, narrative: item.narrative, cause: item.cause, followUp: item.followUp } });
  const current = useWatch({ control });
  const currentItem: MonitoringItem = { ...item, periodicActual: Number(current.periodicActual), actual: Number(current.cumulativeActual), budgetRealization: Number(current.budgetRealization), narrative: current.narrative ?? "", cause: current.cause ?? "", followUp: current.followUp ?? "" };
  const previewItem: MonitoringItem = { ...currentItem, severity: getEffectiveSeverity(currentItem) };
  const causeRequired = isCauseRequired(previewItem.severity);
  const followUpRequired = isFollowUpRequired(previewItem.severity);
  const checks = getCompletenessChecks(previewItem, assignment?.item);
  const completeness = getCompleteness(previewItem, assignment?.item);
  const errorEntries = Object.entries(errors) as [keyof RealizationFormValues, { message?: string }][];
  useEffect(() => {
    let active = true;
    checklistApi.listForSatker().then((rows) => {
      if (!active) return;
      for (const checklist of rows) {
        const checklistItem = checklist.items.find((entry) => entry.monitoringItemId === item.id);
        if (checklistItem) { setAssignment({ checklist, item: checklistItem }); return; }
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [item.id, item.operationalVersion]);

  const payload = (values: RealizationFormValues, version = item.version): RealizationDraftRequest => ({
    version,
    values: [
      { dimension: "PERFORMANCE", valueType: "PERIODIC", actual: String(values.periodicActual ?? 0) },
      { dimension: "PERFORMANCE", valueType: "CUMULATIVE", actual: String(values.cumulativeActual ?? 0) },
      { dimension: "FINANCIAL", valueType: "CUMULATIVE", actual: String(values.budgetRealization ?? 0) },
    ],
    notes: values.narrative ?? "", cause: values.cause ?? "", followUpPlan: values.followUp ?? "",
  });

  const showErrorSummary = () => requestAnimationFrame(() => document.querySelector<HTMLElement>("[role='alert']")?.focus());
  const save = async () => {
    setBusy(true); setNotice(null); setOperationError(null);
    try {
      const values = getValues();
      await saveDraft(item.id, payload(values));
      reset(values);
      setNotice("Draft berhasil disimpan. Jika checklist sebelumnya sudah dikonfirmasi, buka checklist dan konfirmasi ulang sebelum submit.");
    }
    catch (reason) { setOperationError(reason instanceof Error ? reason.message : "Draft gagal disimpan."); }
    finally { setBusy(false); }
  };

  const submit = async (values: RealizationFormValues) => {
    setBusy(true); setNotice(null); setOperationError(null);
    try {
      if (isDirty) {
        await saveDraft(item.id, payload(values));
        reset(values);
        setNotice("Perubahan berhasil disimpan. Buka checklist dan konfirmasi ulang, lalu kembali ke halaman ini untuk mengirim laporan.");
        return;
      }
      if (assignment && assignment.item.readiness !== "CONFIRMED") {
        const missing = assignment.item.unmetRequirements ?? [];
        throw new Error(missing.length > 0
          ? `Checklist belum lengkap: ${missing.join("; ")}. Lengkapi data lalu buka checklist untuk konfirmasi.`
          : "Data checklist sudah lengkap, tetapi belum dikonfirmasi. Buka checklist dan pilih Konfirmasi selesai sebelum mengirim laporan.");
      }
      await transition(item.submissionId, item.status === "REVISION_REQUESTED" ? "RESUBMIT" : "SUBMIT");
      router.push(`/monitoring/${item.id}`);
    } catch (reason) { setOperationError(reason instanceof Error ? reason.message : "Laporan gagal dikirim."); showErrorSummary(); }
    finally { setBusy(false); }
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true); setOperationError(null);
    try {
      for (const file of Array.from(files)) {
        const failed = file.size > 10 * 1024 * 1024 || file.name.toLocaleLowerCase("id-ID").includes("gagal");
        const evidence: EvidenceFile = { id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type || "application/octet-stream", status: failed ? "FAILED" : "UPLOADED", error: failed ? "Ukuran melebihi 10 MB atau file ditandai sebagai skenario gagal." : undefined };
        await addEvidence(item.id, evidence, file);
      }
    } catch (reason) { setOperationError(reason instanceof Error ? reason.message : "Bukti gagal diproses."); }
    finally { setBusy(false); }
  };

  return <form onSubmit={handleSubmit(submit, showErrorSummary)} noValidate className="space-y-6">
    <div aria-live="polite">{notice && <InlineNotice tone="success" text={notice} />}{operationError && <InlineNotice tone="danger" text={operationError} />}</div>
    {errorEntries.length > 0 && <div ref={errorSummaryRef} tabIndex={-1} role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"><div className="flex gap-3"><WarningCircle size={22} weight="fill" className="shrink-0" /><div><p className="font-semibold">Periksa kembali data yang belum sesuai</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{errorEntries.map(([field, error]) => <li key={field}><a className="underline" href={`#${field}`}>{fieldLabels[field]}: {error.message}</a></li>)}</ul></div></div></div>}

    {item.revisionReason && <InlineNotice tone="danger" text={`Catatan Pimpinan: ${item.revisionReason}`} />}
    <section className="surface-card p-5 sm:p-6" aria-labelledby="capaian-heading"><div className="mb-5"><h2 id="capaian-heading" className="text-base font-semibold">Capaian indikator Kinerja</h2><p className="mt-1 text-sm text-muted-foreground">Nilai kumulatif harus sama dengan atau lebih besar dari nilai periodik.</p></div><div className="grid gap-5 md:grid-cols-2"><NumberField id="periodicActual" label="Realisasi periodik" suffix="%" register={register("periodicActual")} error={errors.periodicActual?.message} /><NumberField id="cumulativeActual" label="Realisasi kumulatif" suffix="%" register={register("cumulativeActual")} error={errors.cumulativeActual?.message} /></div><div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm"><span className="text-muted-foreground">Target kumulatif</span><strong className="ml-2 tabular-nums">{item.target === null ? "N/A" : `${item.target}%`}</strong></div></section>
    <section className="surface-card p-5 sm:p-6" aria-labelledby="anggaran-heading"><h2 id="anggaran-heading" className="text-base font-semibold">Realisasi anggaran</h2><p className="mt-1 text-sm text-muted-foreground">Pagu aktif · Versi {item.budgetVersion}: <strong className="text-foreground">{formatRupiah(item.budget)}</strong></p><div className="mt-5"><NumberField id="budgetRealization" label="Realisasi anggaran kumulatif" prefix="Rp" register={register("budgetRealization")} error={errors.budgetRealization?.message} /></div></section>
    <ProcurementPanel item={item} financialActual={Number(current.budgetRealization ?? 0)} />
    <section className="surface-card p-5 sm:p-6" aria-labelledby="narasi-heading"><h2 id="narasi-heading" className="text-base font-semibold">Narasi dan evaluasi</h2><p aria-live="polite" className="mt-1 text-sm text-muted-foreground">Severity saat ini: <strong className="text-foreground">{previewItem.severity === "ON_TRACK" ? "On Track" : previewItem.severity === "WARNING" ? "Warning" : "Critical"}</strong>. {previewItem.severity === "ON_TRACK" ? "Penyebab deviasi dan tindak lanjut bersifat opsional." : previewItem.severity === "WARNING" ? "Penyebab deviasi wajib; tindak lanjut bersifat opsional." : "Penyebab deviasi dan tindak lanjut wajib diisi."}</p><div className="mt-5 space-y-5"><TextAreaField id="narrative" label="Narasi capaian" required register={register("narrative")} error={errors.narrative?.message} placeholder="Jelaskan progres utama..." /><div className="grid gap-5 md:grid-cols-2"><TextAreaField id="cause" label="Penyebab deviasi" required={causeRequired} register={register("cause")} error={errors.cause?.message} placeholder="Jelaskan penyebab deviasi..." /><TextAreaField id="followUp" label="Tindak lanjut" required={followUpRequired} register={register("followUp")} error={errors.followUp?.message} placeholder="Jelaskan rencana tindak lanjut..." /></div></div></section>

    <section className="surface-card p-5 sm:p-6" aria-labelledby="evidence-heading"><h2 id="evidence-heading" className="text-base font-semibold">Bukti dukung</h2><p className="mt-1 text-sm text-muted-foreground">PDF, JPG, atau PNG; maksimal 10 MB.</p><label className="mt-4 flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 text-center hover:border-primary hover:bg-primary-soft"><UploadSimple size={24} className="text-primary" /><span className="mt-2 text-sm font-semibold">Pilih file bukti dukung</span><input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(event) => void upload(event.target.files)} /></label>{item.evidences.length > 0 && <ul className="mt-4 divide-y divide-border">{item.evidences.map((file) => <li key={file.id} className="flex items-center gap-3 py-3"><span className={`grid size-9 place-items-center rounded-lg ${file.status === "UPLOADED" ? "bg-emerald-50 text-success" : "bg-red-50 text-destructive"}`}>{file.status === "UPLOADED" ? <FileText size={18} /> : <XCircle size={18} />}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB · {file.status === "UPLOADED" ? "Berhasil" : file.error}</p></div><button type="button" onClick={() => void removeEvidence(item.id, file.id)} aria-label={`Hapus ${file.name}`} className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-red-50 hover:text-destructive"><Trash size={18} /></button></li>)}</ul>}</section>

    {assignment && <section className="surface-card p-5 sm:p-6" aria-labelledby="leader-checklist-heading"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><h2 id="leader-checklist-heading" className="text-base font-semibold">Checklist dari Pimpinan</h2><p className="mt-1 text-sm text-muted-foreground">{assignment.checklist.title} · status {assignment.item.readiness === "CONFIRMED" ? "sudah dikonfirmasi" : assignment.item.readiness === "READY_TO_CONFIRM" ? "siap dikonfirmasi" : "data belum lengkap"}</p>{assignment.item.unmetRequirements?.length > 0 && <ul className="mt-3 space-y-1.5 text-sm text-amber-900">{assignment.item.unmetRequirements.map((requirement) => <li key={requirement} className="flex items-start gap-2"><WarningCircle size={18} className="mt-0.5 shrink-0" /><span>{requirement}</span></li>)}</ul>}</div><Link href={`/satker/checklists/${assignment.checklist.id}`} className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary-soft">Buka checklist</Link></div></section>}
    <section className="surface-card p-5 sm:p-6" aria-labelledby="completeness-heading"><div className="flex items-center justify-between gap-3"><div><h2 id="completeness-heading" className="text-base font-semibold">Kelengkapan data</h2><p className="mt-1 text-sm text-muted-foreground">Validasi otomatis data wajib sebelum submit/resubmit.</p></div><strong className="text-xl tabular-nums">{completeness ?? "N/A"}%</strong></div><ul className="mt-5 grid gap-3 md:grid-cols-2">{checks.map((check) => <li key={check.key} className="flex items-start gap-3 rounded-lg border border-border p-3">{check.complete ? <CheckCircle size={20} weight="fill" className="shrink-0 text-success" /> : <WarningCircle size={20} weight="fill" className={check.required ? "shrink-0 text-warning" : "shrink-0 text-muted-foreground"} />}<div><p className="text-sm font-semibold">{check.label}</p><p className="mt-0.5 text-xs text-muted-foreground">{check.required ? "Wajib" : "Opsional"} · {check.complete ? "Lengkap" : "Belum lengkap"}</p>{!check.complete && check.fieldHref && <a href={check.fieldHref} className="mt-1 inline-flex text-xs font-semibold text-primary hover:underline">Lengkapi field</a>}</div></li>)}</ul></section>

    <div className="sticky bottom-3 z-20 flex flex-col-reverse gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-[0_8px_30px_rgb(15_23_42/0.12)] backdrop-blur sm:flex-row sm:justify-end"><button type="button" onClick={() => void save()} disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted disabled:opacity-60"><FloppyDisk size={18} /> Simpan draft</button><button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"><PaperPlaneTilt size={18} weight="bold" /> {busy ? "Memproses..." : isDirty ? "Simpan perubahan" : item.status === "REVISION_REQUESTED" ? "Resubmit laporan" : "Submit laporan"}</button></div>
  </form>;
}

function ProcurementPanel({ item, financialActual }: { item: MonitoringItem; financialActual: number }) {
  const { addPackage, addOffer } = useMonitoring();
  const packages = item.packages ?? [];
  const [packageId, setPackageId] = useState(packages[0]?.id ?? "");
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const offersFor = (entry: ProcurementPackage) => entry.offers ?? [];
  const selectedOffers = packages.flatMap((entry) => offersFor(entry).filter((offer) => offer.selected));
  const hpsTotal = packages.reduce((total, entry) => total + entry.hps, 0);
  const selectedOfferTotal = selectedOffers.reduce((total, entry) => total + entry.amount, 0);
  const remaining = item.budget - financialActual;

  async function createPackage(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault(); setFeedback(null);
    if (!event.currentTarget.form) return;
    const data = new FormData(event.currentTarget.form);
    const code = String(data.get("packageCode") ?? "").trim();
    const name = String(data.get("packageName") ?? "").trim();
    const hps = Number(data.get("hps"));
    if (!code || !name || !Number.isFinite(hps) || hps <= 0) {
      setFeedback({ tone: "danger", text: "Lengkapi kode paket, nama pekerjaan, dan HPS lebih dari nol." });
      return;
    }
    if (hps > item.budget) {
      setFeedback({ tone: "danger", text: `HPS tidak boleh melebihi Pagu aktif ${formatRupiah(item.budget)}.` });
      return;
    }
    setBusy(true);
    try {
      const next = await addPackage(item.id, { code, name, hps });
      setPackageId(next.packages?.at(-1)?.id ?? "");
      setFeedback({ tone: "success", text: "Paket dan HPS berhasil disimpan. Konfirmasi checklist lama, jika ada, perlu dilakukan ulang." });
    } catch (reason) { setFeedback({ tone: "danger", text: reason instanceof Error ? reason.message : "Paket gagal disimpan." }); }
    finally { setBusy(false); }
  }

  async function createOffer(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault(); setFeedback(null);
    if (!event.currentTarget.form) return;
    const data = new FormData(event.currentTarget.form);
    const code = String(data.get("offerCode") ?? "").trim();
    const vendor = String(data.get("vendor") ?? "").trim();
    const amount = Number(data.get("amount"));
    if (!packageId) { setFeedback({ tone: "danger", text: "Pilih paket pekerjaan terlebih dahulu." }); return; }
    if (!code || !vendor || !Number.isFinite(amount) || amount < 0) {
      setFeedback({ tone: "danger", text: "Lengkapi kode penawaran, nama penyedia, dan nilai penawaran yang valid." });
      return;
    }
    setBusy(true);
    try {
      await addOffer(item.id, packageId, { code, vendor, amount, selected: data.get("selected") === "on" });
      setFeedback({ tone: "success", text: "Penawaran berhasil disimpan. Konfirmasi checklist kembali setelah seluruh data lengkap." });
    } catch (reason) { setFeedback({ tone: "danger", text: reason instanceof Error ? reason.message : "Penawaran gagal disimpan." }); }
    finally { setBusy(false); }
  }

  return <section className="surface-card p-5 sm:p-6" aria-labelledby="procurement-heading">
    <div><h2 id="procurement-heading" className="text-base font-semibold">HPS dan penawaran</h2><p className="mt-1 text-sm text-muted-foreground">HPS dan penawaran adalah data pembanding. Financial Actual hanya berasal dari realisasi pembayaran.</p></div>
    <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {[['Pagu', item.budget], ['Total HPS', hpsTotal], ['Penawaran terpilih', selectedOfferTotal], ['Realisasi', financialActual], ['Sisa Pagu', remaining]].map(([label, value]) => <div key={String(label)} className="rounded-lg border border-border p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-semibold tabular-nums">{formatRupiah(Number(value))}</dd></div>)}
    </dl>
    <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3"><p className="rounded-lg bg-slate-50 p-3">Pagu − HPS: <strong>{formatRupiah(item.budget - hpsTotal)}</strong></p><p className="rounded-lg bg-slate-50 p-3">HPS − Penawaran: <strong>{formatRupiah(hpsTotal - selectedOfferTotal)}</strong></p><p className="rounded-lg bg-slate-50 p-3">Pagu − Realisasi: <strong>{formatRupiah(remaining)}</strong></p></div>
    {feedback && <div role={feedback.tone === "danger" ? "alert" : "status"} className={`mt-4 rounded-lg border p-3 text-sm ${feedback.tone === "danger" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{feedback.text}</div>}
    {packages.some((entry) => offersFor(entry).some((offer) => offer.amount > entry.hps)) && <div role="status" className="mt-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><WarningCircle size={20} className="shrink-0" />Ada penawaran di atas HPS. Periksa alasan dan lakukan koreksi sebelum submit.</div>}
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <fieldset className="space-y-3 rounded-xl border border-border p-4"><legend className="font-semibold">Tambah paket dan HPS</legend><label className="block text-sm font-medium" htmlFor="packageCode">Kode paket <span aria-label="wajib" className="text-destructive">*</span></label><input id="packageCode" name="packageCode" required placeholder="Contoh: PKG-001" className="min-h-11 w-full rounded-lg border border-border px-3 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100" /><label className="block text-sm font-medium" htmlFor="packageName">Nama pekerjaan <span aria-label="wajib" className="text-destructive">*</span></label><input id="packageName" name="packageName" required placeholder="Nama paket pekerjaan" className="min-h-11 w-full rounded-lg border border-border px-3 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100" /><label className="block text-sm font-medium" htmlFor="hps">Nilai HPS <span aria-label="wajib" className="text-destructive">*</span></label><input id="hps" name="hps" required min="1" max={item.budget} type="number" inputMode="numeric" aria-describedby="hps-help" placeholder="Nilai tanpa pemisah ribuan" className="min-h-11 w-full rounded-lg border border-border px-3 text-sm tabular-nums focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100" /><p id="hps-help" className="text-xs text-muted-foreground">Maksimal sebesar Pagu aktif {formatRupiah(item.budget)}. Realisasi tidak mengurangi batas HPS.</p><button type="button" disabled={busy} onClick={createPackage} className="min-h-11 cursor-pointer rounded-lg border border-primary px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan HPS"}</button></fieldset>
      <fieldset className="space-y-3 rounded-xl border border-border p-4"><legend className="font-semibold">Tambah penawaran</legend><label className="block text-sm font-medium" htmlFor="offerPackage">Paket pekerjaan <span aria-label="wajib" className="text-destructive">*</span></label><select id="offerPackage" required value={packageId} onChange={(event) => setPackageId(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100"><option value="">Pilih paket</option>{packages.map((entry) => <option key={entry.id} value={entry.id}>{entry.code} · {entry.name}</option>)}</select><label className="block text-sm font-medium" htmlFor="offerCode">Kode penawaran <span aria-label="wajib" className="text-destructive">*</span></label><input id="offerCode" name="offerCode" required placeholder="Contoh: OFF-001" className="min-h-11 w-full rounded-lg border border-border px-3 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100" /><label className="block text-sm font-medium" htmlFor="vendor">Nama penyedia <span aria-label="wajib" className="text-destructive">*</span></label><input id="vendor" name="vendor" required placeholder="Nama penyedia" className="min-h-11 w-full rounded-lg border border-border px-3 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100" /><label className="block text-sm font-medium" htmlFor="amount">Nilai penawaran <span aria-label="wajib" className="text-destructive">*</span></label><input id="amount" name="amount" required min="0" type="number" inputMode="numeric" placeholder="Nilai tanpa pemisah ribuan" className="min-h-11 w-full rounded-lg border border-border px-3 text-sm tabular-nums focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100" /><label className="flex min-h-11 items-center gap-2 text-sm"><input name="selected" type="checkbox" className="size-5" />Tandai sebagai penawaran terpilih</label><button type="button" disabled={busy} onClick={createOffer} className="min-h-11 cursor-pointer rounded-lg border border-primary px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan penawaran"}</button></fieldset>
    </div>
    {packages.length > 0 && <div className="mt-5 space-y-3">{packages.map((entry) => <article key={entry.id} className="rounded-xl border border-border p-4"><div className="flex flex-wrap justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary">{entry.code}</p><h3 className="font-semibold">{entry.name}</h3></div><p className="text-sm">HPS <strong>{formatRupiah(entry.hps)}</strong></p></div>{offersFor(entry).length > 0 ? <ul className="mt-3 divide-y divide-border">{offersFor(entry).map((offer) => <li key={offer.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span>{offer.vendor} · {offer.code}{offer.selected ? " · Terpilih" : ""}</span><span className={offer.amount > entry.hps ? "font-semibold text-amber-700" : "font-semibold"}>{formatRupiah(offer.amount)}</span></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">Belum ada penawaran untuk paket ini.</p>}</article>)}</div>}
  </section>;
}

function InlineNotice({ tone, text }: { tone: "success" | "danger"; text: string }) { return <div className={`mb-3 flex gap-3 rounded-xl border p-4 ${tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{tone === "success" ? <CheckCircle size={21} /> : <WarningCircle size={21} />}<p className="text-sm font-medium">{text}</p></div>; }
function NumberField({ id, label, register, error, prefix, suffix }: { id: keyof RealizationFormValues; label: string; register: UseFormRegisterReturn; error?: string; prefix?: string; suffix?: string }) { return <label htmlFor={id} className="block"><span className="mb-2 block text-sm font-semibold">{label} <span aria-label="wajib" className="text-destructive">*</span></span><span className="flex min-h-11 overflow-hidden rounded-lg border border-border bg-card focus-within:border-ring focus-within:ring-2 focus-within:ring-blue-100">{prefix && <span className="grid place-items-center border-r border-border bg-slate-50 px-3 text-sm text-muted-foreground">{prefix}</span>}<input id={id} type="number" step="any" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className="min-w-0 flex-1 px-3 text-sm outline-none" {...register} />{suffix && <span className="grid place-items-center border-l border-border bg-slate-50 px-3 text-sm text-muted-foreground">{suffix}</span>}</span>{error && <span id={`${id}-error`} className="mt-1.5 block text-xs font-medium text-destructive">{error}</span>}</label>; }
function TextAreaField({ id, label, register, error, placeholder, required = false }: { id: keyof RealizationFormValues; label: string; register: UseFormRegisterReturn; error?: string; placeholder: string; required?: boolean }) { return <label htmlFor={id} className="block"><span className="mb-2 block text-sm font-semibold">{label} {required && <span aria-label="wajib" className="text-destructive">*</span>}</span><textarea id={id} rows={4} required={required} aria-required={required} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} placeholder={placeholder} className="w-full resize-y rounded-lg border border-border px-3 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:border-ring focus:ring-2 focus:ring-blue-100" {...register} />{error && <span id={`${id}-error`} className="mt-1.5 block text-xs font-medium text-destructive">{error}</span>}</label>; }
