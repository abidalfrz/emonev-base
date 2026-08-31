"use client";

import { useEffect, useRef, useState } from "react";

import type { ReviewAction } from "../domain/types";

const copy: Record<Exclude<ReviewAction, "START_REVIEW">, { title: string; description: string; confirm: string }> = {
  REQUEST_REVISION: { title: "Minta perbaikan laporan", description: "Submission dikembalikan kepada Satker dan dapat diedit kembali.", confirm: "Kirim permintaan revisi" },
  VERIFY: { title: "Tetapkan sebagai data resmi", description: "Revision aktif akan menjadi immutable dan dapat digunakan pada laporan resmi.", confirm: "Verifikasi submission" },
  REOPEN: { title: "Buka kembali data Verified", description: "Revision resmi lama tetap immutable. Sistem membuat revision baru untuk dikoreksi Satker.", confirm: "Buat revision baru" },
};

export function ReviewActionDialog({ action, pending, error, onClose, onConfirm }: { action: Exclude<ReviewAction, "START_REVIEW"> | null; pending: boolean; error: string | null; onClose: () => void; onConfirm: (input: { reason?: string; note?: string; confirmation?: boolean }) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  useEffect(() => { const dialog = ref.current; if (action && dialog && !dialog.open) { setReason(""); setNote(""); setConfirmation(false); dialog.showModal(); } if (!action && dialog?.open) dialog.close(); }, [action]);
  if (!action) return null;
  const requiresReason = action === "REQUEST_REVISION" || action === "REOPEN";
  const details = copy[action];
  const disabled = pending || (requiresReason && !reason.trim()) || (action === "VERIFY" && !confirmation);
  return <dialog ref={ref} onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }} className="m-auto w-[min(92vw,520px)] rounded-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-slate-950/50"><form method="dialog" onSubmit={(event) => { event.preventDefault(); if (!disabled) onConfirm({ reason: reason.trim() || undefined, note: note.trim() || undefined, confirmation }); }}><div className="border-b border-border p-6"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Konfirmasi workflow</p><h2 className="mt-2 text-xl font-bold">{details.title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{details.description}</p></div><div className="space-y-4 p-6">{requiresReason ? <label><span className="text-sm font-semibold">Alasan <span className="text-destructive">(wajib)</span></span><textarea autoFocus value={reason} onChange={(event) => setReason(event.target.value)} rows={4} maxLength={5000} aria-describedby="reason-helper" className="mt-2 w-full rounded-lg border border-border p-3 text-sm" placeholder={action === "REOPEN" ? "Jelaskan koreksi yang diperlukan…" : "Jelaskan bagian yang harus diperbaiki…"} /><span id="reason-helper" className="mt-1 block text-xs text-muted-foreground">Alasan akan dicatat pada workflow timeline dan ditampilkan kepada Satker.</span></label> : <><label><span className="text-sm font-semibold">Catatan verifikasi <span className="font-normal text-muted-foreground">(opsional)</span></span><textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={5000} className="mt-2 w-full rounded-lg border border-border p-3 text-sm" /></label><label className="flex cursor-pointer gap-3 rounded-lg border border-blue-200 bg-primary-soft p-4"><input autoFocus type="checkbox" checked={confirmation} onChange={(event) => setConfirmation(event.target.checked)} className="mt-0.5 size-4" /><span className="text-sm leading-5"><span className="block font-semibold text-blue-950">Saya telah memeriksa submission ini</span><span className="mt-1 block text-xs text-blue-800">Saya memahami data akan menjadi resmi dan read-only.</span></span></label></>}{error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-destructive">{error}</p>}</div><div className="flex flex-col-reverse gap-2 border-t border-border p-4 sm:flex-row sm:justify-end"><button type="button" disabled={pending} onClick={onClose} className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted disabled:opacity-50">Batal</button><button type="submit" disabled={disabled} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Memproses…" : details.confirm}</button></div></form></dialog>;
}
