"use client";

import { CheckCircle, ClipboardText, PaperPlaneTilt, Plus, Trash, WarningCircle } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { MonitoringChecklist } from "@/features/checklists/domain/types";
import { checklistApi } from "@/features/checklists/services/checklist-api";

interface MonitoringChoice { id: string; organizationId: string; fiscalYearId: string; periodId: string; activityCode: string; subactivityCode: string; indicatorCode: string; }
const requirementLabels = { requirePerformance: "Realisasi kinerja", requireFinancial: "Realisasi keuangan", requireHps: "HPS", requireOffers: "Penawaran terpilih", requireEvidence: "Bukti dukung" } as const;

export default function ChecklistPage() {
  const [rows, setRows] = useState<MonitoringChecklist[]>([]);
  const [monitoringItems, setMonitoringItems] = useState<MonitoringChoice[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedMonitoringIds, setSelectedMonitoringIds] = useState([""]);
  const load = useCallback(async () => {
    try {
      const [checklists, monitoringResponse] = await Promise.all([checklistApi.listForPimpinan(), fetch("/api/v1/monitoring-items", { credentials: "include" }).then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body?.error?.message ?? "Monitoring Item gagal dimuat."); return body.data as Array<{ item: MonitoringChoice }>; })]);
      setRows(checklists); setMonitoringItems(monitoringResponse.map((entry) => entry.item)); setError(null);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Checklist gagal dimuat."); }
  }, []);
  useEffect(() => {
    let active = true;
    Promise.all([checklistApi.listForPimpinan(), fetch("/api/v1/monitoring-items", { credentials: "include" }).then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body?.error?.message ?? "Monitoring Item gagal dimuat."); return body.data as Array<{ item: MonitoringChoice }>; })])
      .then(([checklists, monitoringResponse]) => { if (active) { setRows(checklists); setMonitoringItems(monitoringResponse.map((entry) => entry.item)); } })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Checklist gagal dimuat."); });
    return () => { active = false; };
  }, []);
  const choicesById = useMemo(() => new Map(monitoringItems.map((item) => [item.id, item])), [monitoringItems]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(null); setError(null);
    const form = event.currentTarget; const data = new FormData(form); const selected = selectedMonitoringIds.map((id) => choicesById.get(id));
    const requirements = Object.keys(requirementLabels).filter((key) => data.get(key) === "on");
    if (selected.some((item) => !item)) { setError("Pilih Monitoring Item untuk setiap butir checklist."); return; }
    if (new Set(selectedMonitoringIds).size !== selectedMonitoringIds.length) { setError("Monitoring Item yang sama tidak boleh dipilih dua kali."); return; }
    if (requirements.length === 0) { setError("Pilih minimal satu persyaratan checklist."); return; }
    setBusy(true);
    try {
      const selectedItems = selected as MonitoringChoice[];
      if (selectedItems.some((item) => item.organizationId !== selectedItems[0].organizationId || item.fiscalYearId !== selectedItems[0].fiscalYearId || item.periodId !== selectedItems[0].periodId)) { setError("Semua butir harus berasal dari OPD, tahun, dan periode yang sama."); return; }
      await checklistApi.create({ code: String(data.get("code")), title: String(data.get("title")), organizationId: selectedItems[0].organizationId, fiscalYearId: selectedItems[0].fiscalYearId, periodId: selectedItems[0].periodId, dueAt: new Date(String(data.get("dueAt"))).toISOString(), items: selectedItems.map((item) => ({ monitoringItemId: item.id, activityCode: item.activityCode, subactivityCode: item.subactivityCode, indicatorCode: item.indicatorCode, required: true, requirePerformance: data.get("requirePerformance") === "on", requireFinancial: data.get("requireFinancial") === "on", requireHps: data.get("requireHps") === "on", requireOffers: data.get("requireOffers") === "on", requireEvidence: data.get("requireEvidence") === "on" })) });
      form.reset(); setSelectedMonitoringIds([""]); setMessage("Checklist draft berhasil dibuat."); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Checklist gagal dibuat."); } finally { setBusy(false); }
  }
  async function publish(id: string) { setBusy(true); setMessage(null); setError(null); try { await checklistApi.publish(id); setMessage("Checklist diterbitkan dan sudah tersedia untuk Satker terkait."); await load(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Checklist gagal diterbitkan."); } finally { setBusy(false); } }

  return <div className="space-y-6">
    <header><p className="text-xs font-semibold uppercase tracking-[.12em] text-primary">Pengaturan monitoring</p><h1 className="mt-1 text-2xl font-bold">Checklist monitoring</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Tentukan data yang wajib dilengkapi. Setelah diterbitkan, checklist muncul pada OPD yang dipilih dan dikonfirmasi oleh Satker.</p></header>
    <div aria-live="polite">{message && <Notice tone="success" text={message} />}{error && <Notice tone="danger" text={error} />}</div>
    <form onSubmit={create} className="surface-card p-5 sm:p-6"><h2 className="font-semibold">Buat checklist</h2><div className="mt-4 grid gap-4 md:grid-cols-2"><Field name="code" label="Kode checklist" /><Field name="title" label="Judul" /><fieldset className="space-y-3 md:col-span-2"><legend className="text-sm font-semibold">Monitoring Item</legend>{selectedMonitoringIds.map((value, index) => <div key={index} className="flex gap-2"><select required value={value} onChange={(event) => setSelectedMonitoringIds((current) => current.map((entry, itemIndex) => itemIndex === index ? event.target.value : entry))} className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 font-normal focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100"><option value="">Pilih OPD, kegiatan, dan indikator</option>{monitoringItems.map((item) => <option key={item.id} value={item.id}>{item.organizationId} · {item.activityCode} · {item.indicatorCode}</option>)}</select>{selectedMonitoringIds.length > 1 && <button type="button" aria-label={`Hapus butir ${index + 1}`} onClick={() => setSelectedMonitoringIds((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-border text-destructive hover:bg-red-50"><Trash size={18} aria-hidden="true" /></button>}</div>)}<button type="button" onClick={() => setSelectedMonitoringIds((current) => [...current, ""])} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted"><Plus size={18} aria-hidden="true" />Tambah butir</button></fieldset><label className="grid gap-1.5 text-sm font-semibold">Tenggat<input required name="dueAt" type="datetime-local" className="min-h-11 rounded-lg border border-border px-3 font-normal focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100" /></label></div><fieldset className="mt-5"><legend className="text-sm font-semibold">Persyaratan yang diperiksa</legend><p className="mt-1 text-xs text-muted-foreground">Satker baru dapat mengonfirmasi setelah data terpilih lolos validasi sistem.</p><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(requirementLabels).map(([name, label]) => <label key={name} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 text-sm"><input type="checkbox" name={name} className="size-5 accent-primary" defaultChecked={name === "requirePerformance" || name === "requireFinancial"} />{label}</label>)}</div></fieldset><button disabled={busy} className="mt-5 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"><ClipboardText size={19} aria-hidden="true" />{busy ? "Memproses..." : "Simpan draft"}</button></form>
    <section className="surface-card overflow-hidden"><div className="border-b border-border p-5"><h2 className="font-semibold">Daftar checklist</h2></div><div className="divide-y divide-border">{rows.map((row) => <article key={row.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"><div><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold text-primary">{row.code}</p><span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-semibold">{row.status}</span>{row.isOverdue && <span className="text-xs font-semibold text-warning">Terlambat</span>}</div><h3 className="mt-1 font-semibold">{row.title}</h3><p className="mt-1 text-xs text-muted-foreground">OPD {row.organizationId} · {row.periodId} · {row.completedItems}/{row.totalItems} dikonfirmasi</p></div>{row.status === "DRAFT" ? <button disabled={busy} onClick={() => void publish(row.id)} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-primary px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft disabled:opacity-60"><PaperPlaneTilt size={18} aria-hidden="true" />Publikasikan</button> : <span className="inline-flex items-center gap-2 text-sm font-semibold text-success"><CheckCircle size={19} weight="fill" aria-hidden="true" />Terhubung ke Satker</span>}</article>)}{rows.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">Belum ada checklist.</p>}</div></section>
  </div>;
}

function Field({ name, label }: { name: string; label: string }) { return <label className="grid gap-1.5 text-sm font-semibold">{label}<input required name={name} className="min-h-11 rounded-lg border border-border px-3 font-normal focus:border-ring focus:outline-none focus:ring-2 focus:ring-blue-100" /></label>; }
function Notice({ tone, text }: { tone: "success" | "danger"; text: string }) { return <div role={tone === "danger" ? "alert" : "status"} className={`flex gap-2 rounded-xl border p-4 text-sm ${tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{tone === "success" ? <CheckCircle size={20} weight="fill" aria-hidden="true" /> : <WarningCircle size={20} weight="fill" aria-hidden="true" />}{text}</div>; }
