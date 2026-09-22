"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Buildings, Database, Plus } from "@phosphor-icons/react";
import { AdminPage } from "@/features/admin/components/admin-page-state";
import { useAdmin } from "@/features/admin/components/admin-provider";
import { isOrganizationScopedMasterKind } from "@/features/admin/domain/policy";
import type { MasterKind } from "@/features/admin/domain/types";

const kinds: [MasterKind, string][] = [
  ["PROGRAM", "Program"],
  ["ACTIVITY", "Kegiatan"],
  ["SUBACTIVITY", "Subkegiatan"],
  ["MEASURE", "Tolok Ukur"],
  ["INDICATOR", "Indikator"],
  ["UNIT", "Satuan"],
  ["FUNDING_SOURCE", "Sumber dana"],
];

const parentKinds: Partial<Record<MasterKind, MasterKind>> = {
  ACTIVITY: "PROGRAM",
  SUBACTIVITY: "ACTIVITY",
  MEASURE: "SUBACTIVITY",
  INDICATOR: "MEASURE",
};

export default function Page() {
  const { state, addMasterRecord } = useAdmin();
  const [kind, setKind] = useState<MasterKind>("PROGRAM");
  const [organizationId, setOrganizationId] = useState("");
  const [parentId, setParentId] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");

  const scoped = isOrganizationScopedMasterKind(kind);
  const parentKind = parentKinds[kind];
  const organizations = state?.organizations.filter(
    (organization) => organization.label === "OPD" && organization.status === "ACTIVE",
  ) ?? [];
  const selectedOrganization = organizations.find(
    (organization) => organization.id === organizationId,
  );
  const rows = state?.masterRecords.filter(
    (record) => record.kind === kind && (!scoped || record.organizationId === organizationId),
  ) ?? [];
  const parentOptions = useMemo(
    () => state?.masterRecords.filter(
      (record) => record.kind === parentKind && record.organizationId === organizationId,
    ) ?? [],
    [organizationId, parentKind, state?.masterRecords],
  );

  function resetForm() {
    setParentId("");
    setCode("");
    setName("");
  }

  function selectOrganization(nextOrganizationId: string) {
    setOrganizationId(nextOrganizationId);
    resetForm();
  }

  function selectKind(nextKind: MasterKind) {
    setKind(nextKind);
    resetForm();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    await addMasterRecord({
      kind,
      code,
      name,
      organizationId: scoped ? organizationId : undefined,
      parentId: parentKind ? parentId : undefined,
    });
    setCode("");
    setName("");
  }

  const currentKindLabel = kinds.find(([value]) => value === kind)?.[1];
  const parentKindLabel = kinds.find(([value]) => value === parentKind)?.[1];

  return (
    <AdminPage
      title="Master Data"
      description="Pilih OPD untuk mengelola hierarki Program, Kegiatan, Subkegiatan, Tolok Ukur, dan Indikator. Satuan dan Sumber Dana berlaku global."
    >
      {state && (
        <div className="space-y-6">
          <section className="surface-card p-5">
            <div className="flex items-start gap-3">
              <span className="rounded-lg bg-primary-soft p-2 text-primary">
                <Buildings size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <label htmlFor="master-organization" className="text-sm font-bold">
                  OPD aktif
                </label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pilihan ini menjadi scope untuk seluruh data perencanaan di bawahnya.
                </p>
                <select
                  id="master-organization"
                  value={organizationId}
                  onChange={(event) => selectOrganization(event.target.value)}
                  className="mt-3 min-h-11 w-full rounded-lg border border-border bg-background px-3 sm:max-w-md"
                >
                  <option value="">Pilih OPD</option>
                  {organizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.code} · {organization.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section className="surface-card overflow-hidden">
              <div
                role="tablist"
                aria-label="Jenis master data"
                className="flex overflow-x-auto border-b border-border p-2"
              >
                {kinds.map(([value, label]) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={kind === value}
                    key={value}
                    onClick={() => selectKind(value)}
                    className={`min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold ${
                      kind === value
                        ? "bg-primary-soft text-primary"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {scoped && !organizationId ? (
                <div className="grid min-h-72 place-items-center p-8 text-center">
                  <div className="max-w-md">
                    <Buildings size={36} className="mx-auto text-muted-foreground" aria-hidden="true" />
                    <h2 className="mt-4 font-bold">Pilih OPD terlebih dahulu</h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Daftar {currentKindLabel?.toLowerCase()} baru ditampilkan setelah scope OPD dipilih.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="border-b border-border px-5 py-3 text-sm text-muted-foreground">
                    {scoped ? (
                      <>Scope: <strong className="text-foreground">{selectedOrganization?.name}</strong></>
                    ) : (
                      <>Scope: <strong className="text-foreground">Referensi global</strong></>
                    )}
                  </div>
                  <div className="divide-y divide-border md:hidden">
                    {rows.map((row) => {
                      const parent = state.masterRecords.find((item) => item.id === row.parentId);
                      return (
                        <article key={row.id} className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold">{row.name}</p>
                              <p className="mt-1 font-mono text-xs font-semibold text-muted-foreground">{row.code}</p>
                            </div>
                            <span className={`status-badge shrink-0 ${row.status === "ACTIVE" ? "status-verified" : "status-draft"}`}>
                              {row.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
                            </span>
                          </div>
                          <dl className="mt-3 rounded-lg bg-muted p-3 text-sm">
                            <dt className="text-xs text-muted-foreground">Induk / Aturan</dt>
                            <dd className="mt-1 font-medium">
                              {parent?.name ?? row.aggregation ?? row.direction ?? row.unit ?? "—"}
                            </dd>
                          </dl>
                        </article>
                      );
                    })}
                  </div>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[620px] text-left text-sm">
                      <thead className="bg-muted text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="px-5 py-3">Kode</th>
                          <th className="px-4 py-3">Nama</th>
                          <th className="px-4 py-3">Induk / Aturan</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {rows.map((row) => {
                          const parent = state.masterRecords.find((item) => item.id === row.parentId);
                          return (
                            <tr key={row.id}>
                              <td className="px-5 py-4 font-mono text-xs font-semibold">{row.code}</td>
                              <td className="px-4 py-4 font-semibold">{row.name}</td>
                              <td className="px-4 py-4 text-muted-foreground">
                                {parent?.name ?? row.aggregation ?? row.direction ?? row.unit ?? "—"}
                              </td>
                              <td className="px-5 py-4">
                                <span className={`status-badge ${row.status === "ACTIVE" ? "status-verified" : "status-draft"}`}>
                                  {row.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {rows.length === 0 && (
                    <p className="p-8 text-center text-muted-foreground">
                      Belum ada {currentKindLabel?.toLowerCase()} pada scope ini.
                    </p>
                  )}
                </>
              )}
            </section>

            <form onSubmit={submit} className="surface-card h-fit p-5">
              <div className="flex items-center gap-2">
                <Database size={20} className="text-primary" aria-hidden="true" />
                <h2 className="font-bold">Tambah {currentKindLabel}</h2>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {scoped
                  ? organizationId
                    ? `Data akan tersimpan pada ${selectedOrganization?.name}.`
                    : "Pilih OPD agar form dapat digunakan."
                  : "Data ini dapat digunakan oleh seluruh OPD."}
              </p>

              <fieldset disabled={scoped && !organizationId} className="disabled:opacity-60">
                {parentKind && (
                  <label className="mt-5 grid gap-1.5 text-sm font-semibold">
                    {parentKindLabel} induk
                    <select
                      required
                      value={parentId}
                      onChange={(event) => setParentId(event.target.value)}
                      className="min-h-11 rounded-lg border border-border bg-background px-3 font-normal"
                    >
                      <option value="">Pilih {parentKindLabel?.toLowerCase()}</option>
                      {parentOptions.map((record) => (
                        <option key={record.id} value={record.id}>
                          {record.code} · {record.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="mt-4 grid gap-1.5 text-sm font-semibold">
                  Kode
                  <input
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value.toUpperCase())}
                    placeholder="Contoh: PRG-004"
                    className="min-h-11 rounded-lg border border-border px-3 font-normal"
                  />
                </label>
                <label className="mt-4 grid gap-1.5 text-sm font-semibold">
                  Nama
                  <input
                    required
                    minLength={3}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="min-h-11 rounded-lg border border-border px-3 font-normal"
                  />
                </label>
                <button
                  type="submit"
                  className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Plus size={18} aria-hidden="true" />
                  Tambah data
                </button>
              </fieldset>
            </form>
          </div>
        </div>
      )}
    </AdminPage>
  );
}
