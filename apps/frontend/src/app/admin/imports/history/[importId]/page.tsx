"use client";

import { ArrowLeft, ArrowRight, FileArrowUp, SpinnerGap } from "@phosphor-icons/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { AdminPage } from "@/features/admin/components/admin-page-state";
import { ImportJobView } from "@/features/admin/components/import-job-view";
import { useAdmin } from "@/features/admin/components/admin-provider";
import type { ImportJob } from "@/features/admin/domain/types";

export default function Page() {
  const params = useParams<{ importId: string }>();
  const { state, getImport } = useAdmin();
  const [job, setJob] = useState<ImportJob | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getImport(params.importId)
      .then((item) => { if (active) setJob(item); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Detail import gagal dimuat."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [getImport, params.importId]);

  return (
    <AdminPage
      title="Detail Riwayat Impor"
      description="Hasil validasi dan perubahan per sheet untuk satu file workbook."
      action={<Link href="/admin/imports" className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted"><FileArrowUp size={19} aria-hidden="true" />Impor file baru</Link>}
    >
      {state && <div className="space-y-4"><Link href="/admin/imports/history" className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft size={17} aria-hidden="true" />Kembali ke riwayat</Link>{loading && <div className="surface-card flex min-h-48 items-center justify-center gap-2 p-6 text-sm text-muted-foreground" aria-busy="true"><SpinnerGap size={20} className="animate-spin" aria-hidden="true" />Memuat detail…</div>}{error && <div role="alert" className="surface-card border-red-200 bg-red-50 p-5 text-sm text-destructive"><p className="font-semibold">Detail tidak dapat ditampilkan</p><p className="mt-1">{error}</p></div>}{job && <><ImportJobView job={job} />{job.status === "READY_FOR_PREVIEW" && job.validRows > 0 && job.errorRows === 0 && <div className="surface-card flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"><p className="text-sm text-muted-foreground">Job ini belum dikonfirmasi dan masih dapat dilanjutkan.</p><Link href={`/admin/imports?importId=${encodeURIComponent(job.id)}`} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-hover">Lanjutkan impor<ArrowRight size={18} aria-hidden="true" /></Link></div>}{job.status === "FAILED" && <div className="surface-card flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"><p className="text-sm text-muted-foreground">Perbaiki workbook berdasarkan daftar error, kemudian unggah sebagai job baru.</p><Link href="/admin/imports" className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-hover"><FileArrowUp size={18} aria-hidden="true" />Impor ulang</Link></div>}</>}</div>}
    </AdminPage>
  );
}
