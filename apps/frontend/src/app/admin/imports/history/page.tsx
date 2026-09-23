"use client";

import { ArrowLeft, CaretLeft, CaretRight, FileArrowUp, FileXls, MagnifyingGlass, SpinnerGap } from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminPage } from "@/features/admin/components/admin-page-state";
import { ImportStatusBadge } from "@/features/admin/components/import-job-view";
import { useAdmin } from "@/features/admin/components/admin-provider";
import type { ImportJob, ImportJobStatus, ImportListResult } from "@/features/admin/domain/types";

const emptyResult: ImportListResult = { items: [], page: 1, pageSize: 20, totalItems: 0, totalPages: 0 };

export default function Page() {
  const { state, listImports } = useAdmin();
  const [result, setResult] = useState(emptyResult);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ImportJobStatus | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await listImports({ page, pageSize: 20, search, status });
      setError(null);
      setResult(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Riwayat import gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, [listImports, page, search, status]);

  useEffect(() => {
    let active = true;
    listImports({ page, pageSize: 20, search, status })
      .then((next) => {
        if (!active) return;
        setError(null);
        setResult(next);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Riwayat import gagal dimuat.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [listImports, page, search, status]);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  }

  return (
    <AdminPage
      title="Riwayat Impor Excel"
      description="Telusuri file yang pernah divalidasi, hasil pemeriksaan, dan status prosesnya."
      action={<Link href="/admin/imports" className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"><FileArrowUp size={19} aria-hidden="true" />Impor file baru</Link>}
    >
      {state && (
        <div className="space-y-4">
          <Link href="/admin/imports" className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft size={17} aria-hidden="true" />Kembali ke wizard</Link>
          <form onSubmit={submitSearch} className="surface-card grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
            <label className="grid gap-1.5 text-sm font-semibold" htmlFor="history-search">Cari nama file<input id="history-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} className="min-h-11 rounded-lg border border-border bg-card px-3 font-normal outline-none focus:border-primary focus:ring-2 focus:ring-ring/20" placeholder="Contoh: template-2026.xlsx" /></label>
            <label className="grid gap-1.5 text-sm font-semibold" htmlFor="history-status">Status<select id="history-status" value={status} onChange={(event) => { setLoading(true); setStatus(event.target.value as ImportJobStatus | ""); setPage(1); }} className="min-h-11 cursor-pointer rounded-lg border border-border bg-card px-3 font-normal outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"><option value="">Semua status</option><option value="READY_FOR_PREVIEW">Siap dikonfirmasi</option><option value="AWAITING_APPROVAL">Menunggu pengisian dari Satker dan Pimpinan</option><option value="COMPLETED">Selesai</option><option value="FAILED">Validasi gagal</option></select></label>
            <button className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-primary px-4 font-semibold text-primary transition-colors hover:bg-primary-soft"><MagnifyingGlass size={18} aria-hidden="true" />Cari</button>
          </form>

          {error && <div role="alert" className="surface-card border-red-200 bg-red-50 p-4 text-sm text-destructive">{error} <button type="button" onClick={() => { setLoading(true); void load(); }} className="ml-2 cursor-pointer font-semibold underline">Coba lagi</button></div>}
          {loading ? <div className="surface-card flex min-h-48 items-center justify-center gap-2 p-6 text-sm text-muted-foreground" aria-busy="true"><SpinnerGap size={20} className="animate-spin" aria-hidden="true" />Memuat riwayat…</div> : result.items.length === 0 ? <div className="surface-card p-8 text-center"><FileXls size={32} className="mx-auto text-muted-foreground" aria-hidden="true" /><h2 className="mt-3 font-semibold">{search || status ? "Tidak ada hasil yang cocok" : "Belum ada riwayat impor"}</h2><p className="mt-1 text-sm text-muted-foreground">{search || status ? "Ubah pencarian atau filter status untuk melihat job lain." : "Riwayat akan muncul setelah workbook pertama divalidasi."}</p></div> : <HistoryTable jobs={result.items} />}

          {!loading && result.totalItems > 0 && (
            <div className="flex flex-col justify-between gap-3 text-sm sm:flex-row sm:items-center">
              <p className="text-muted-foreground">Menampilkan {(result.page - 1) * result.pageSize + 1}–{Math.min(result.page * result.pageSize, result.totalItems)} dari {result.totalItems} job</p>
              <div className="flex items-center gap-2"><button type="button" onClick={() => { setLoading(true); setPage((value) => Math.max(1, value - 1)); }} disabled={result.page <= 1} className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-lg border border-border px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50"><CaretLeft size={16} aria-hidden="true" />Sebelumnya</button><span className="px-2 tabular-nums">{result.page} / {Math.max(1, result.totalPages)}</span><button type="button" onClick={() => { setLoading(true); setPage((value) => value + 1); }} disabled={result.page >= result.totalPages} className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-lg border border-border px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50">Berikutnya<CaretRight size={16} aria-hidden="true" /></button></div>
            </div>
          )}
        </div>
      )}
    </AdminPage>
  );
}

function HistoryTable({ jobs }: { jobs: ImportJob[] }) {
  return (
    <section className="surface-card overflow-hidden" aria-label="Daftar riwayat impor">
      <div className="divide-y divide-border md:hidden">{jobs.map((job) => <article key={job.id} className="p-4"><div className="flex items-start gap-3"><FileXls size={23} className="shrink-0 text-primary" aria-hidden="true" /><div className="min-w-0 flex-1"><h2 className="break-words font-semibold">{job.fileName}</h2><p className="mt-1 text-xs text-muted-foreground">{new Date(job.createdAt).toLocaleString("id-ID")}</p><div className="mt-3"><ImportStatusBadge status={job.status} /></div><p className="mt-3 text-xs text-muted-foreground">{job.totalRows} total · {job.validRows} valid · {job.errorRows} error</p><Link href={`/admin/imports/history/${job.id}`} className="mt-3 inline-flex min-h-10 cursor-pointer items-center font-semibold text-primary hover:underline">Lihat detail</Link></div></div></article>)}</div>
      <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-border bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">File</th><th className="px-4 py-3">Waktu upload</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Ringkasan baris</th><th className="px-5 py-3 text-right">Aksi</th></tr></thead><tbody className="divide-y divide-border">{jobs.map((job) => <tr key={job.id}><td className="px-5 py-4"><span className="flex min-w-0 items-center gap-2 font-semibold"><FileXls size={20} className="shrink-0 text-primary" aria-hidden="true" /><span className="break-all">{job.fileName}</span></span></td><td className="px-4 py-4 text-muted-foreground">{new Date(job.createdAt).toLocaleString("id-ID")}</td><td className="px-4 py-4"><ImportStatusBadge status={job.status} /></td><td className="px-4 py-4 tabular-nums">{job.totalRows} total · {job.validRows} valid · {job.errorRows} error</td><td className="px-5 py-4 text-right"><Link href={`/admin/imports/history/${job.id}`} className="inline-flex min-h-10 cursor-pointer items-center font-semibold text-primary hover:underline">Lihat detail</Link></td></tr>)}</tbody></table></div>
    </section>
  );
}
