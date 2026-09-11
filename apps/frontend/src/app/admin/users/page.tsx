"use client";

import { useState } from "react";
import { Buildings, CheckCircle, FloppyDisk, UserCircle } from "@phosphor-icons/react";
import { AdminPage } from "@/features/admin/components/admin-page-state";
import { useAdmin } from "@/features/admin/components/admin-provider";
import type { AdminOrganization, AdminUser, UserAccessUpdateInput } from "@/features/admin/domain/types";
import type { Role } from "@/features/auth/domain";

interface UserAccessCardProps {
  user: AdminUser;
  organizations: AdminOrganization[];
  onUpdate(id: string, input: UserAccessUpdateInput): Promise<void>;
}

function UserAccessCard({ user, organizations, onUpdate }: UserAccessCardProps) {
  const activeOpds = organizations.filter(
    (organization) => organization.label === "OPD" && organization.status === "ACTIVE",
  );
  const institution = organizations.find(
    (organization) => organization.parentId === null && organization.status === "ACTIVE",
  );
  const initialScopeId = activeOpds.some((organization) => organization.id === user.scopeIds[0])
    ? user.scopeIds[0]
    : activeOpds[0]?.id ?? "";
  const [role, setRole] = useState<Role>(user.role);
  const [scopeId, setScopeId] = useState(initialScopeId);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const isSatker = role === "SATKER";

  async function saveAccess() {
    setSaving(true);
    setFeedback(null);
    try {
      await onUpdate(user.id, {
        role,
        ...(isSatker ? { scopeIds: [scopeId] } : {}),
      });
      setFeedback(
        isSatker
          ? "Role dan scope OPD berhasil disimpan."
          : "Role berhasil disimpan dengan scope institusi otomatis.",
      );
    } catch {
      // Error rinci ditampilkan oleh AdminPage dari provider.
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive() {
    setSaving(true);
    setFeedback(null);
    try {
      await onUpdate(user.id, { active: user.status !== "ACTIVE" });
      setFeedback(user.status === "ACTIVE" ? "Pengguna dinonaktifkan." : "Pengguna diaktifkan.");
    } catch {
      // Error rinci ditampilkan oleh AdminPage dari provider.
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="surface-card min-w-0 max-w-full p-5">
      <div className="flex min-w-0 flex-wrap items-start gap-3">
        <UserCircle size={38} className="shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="font-bold">{user.name}</h2>
          <p className="truncate text-sm text-muted-foreground">{user.email}</p>
        </div>
        <span
          className={`${user.status === "ACTIVE" ? "status-badge status-verified" : "status-badge status-draft"} ml-auto shrink-0`}
        >
          {user.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
        </span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label htmlFor={`role-${user.id}`} className="grid gap-1.5 text-sm font-semibold">
          <span>
            Role<span className="sr-only"> untuk {user.name}</span>
          </span>
          <select
            id={`role-${user.id}`}
            value={role}
            onChange={(event) => {
              setRole(event.target.value as Role);
              setFeedback(null);
            }}
            className="min-h-11 min-w-0 w-full rounded-lg border border-border bg-card px-3 font-normal"
          >
            <option value="ADMIN">Admin</option>
            <option value="SATKER">Satker</option>
            <option value="PIMPINAN">Pimpinan</option>
          </select>
        </label>

        {isSatker ? (
          <label htmlFor={`scope-${user.id}`} className="grid gap-1.5 text-sm font-semibold">
            <span>
              Scope OPD<span className="sr-only"> untuk {user.name}</span>
            </span>
            <select
              id={`scope-${user.id}`}
              value={scopeId}
              onChange={(event) => {
                setScopeId(event.target.value);
                setFeedback(null);
              }}
              required
              className="min-h-11 min-w-0 w-full rounded-lg border border-border bg-card px-3 font-normal"
            >
              {activeOpds.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.code} · {organization.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="grid gap-1.5 text-sm">
            <span className="font-semibold">Scope akses</span>
            <div className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-border bg-muted/50 px-3">
              <Buildings size={18} className="shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block font-medium">{institution?.name ?? "Institution"}</span>
                <span className="block text-xs text-muted-foreground">
                  Terpasang otomatis untuk {role === "ADMIN" ? "Admin" : "Pimpinan"}
                </span>
              </span>
            </div>
          </div>
        )}
      </div>

      {feedback && (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm text-success">
          <CheckCircle size={18} weight="fill" aria-hidden="true" />
          {feedback}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
        <button
          type="button"
          onClick={toggleActive}
          disabled={saving}
          className="min-h-11 rounded-lg border border-border px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {user.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
        </button>
        <button
          type="button"
          onClick={saveAccess}
          disabled={saving || (isSatker && !scopeId)}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FloppyDisk size={17} aria-hidden="true" />
          {saving ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </article>
  );
}

export default function Page() {
  const { state, updateUser } = useAdmin();
  const [filter, setFilter] = useState("");
  const users = state?.users.filter((user) =>
    `${user.name} ${user.email}`.toLowerCase().includes(filter.toLowerCase()),
  ) ?? [];

  return (
    <AdminPage
      title="Pengguna & Role"
      description="Kelola tiga role baseline. Scope OPD dipilih hanya untuk Satker; Admin dan Pimpinan otomatis memakai scope institusi."
    >
      {state && (
        <div className="space-y-4">
          <div className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <label htmlFor="user-search" className="flex-1 text-sm font-semibold">
              Cari pengguna
              <input
                id="user-search"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="Nama atau email"
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border px-3 font-normal"
              />
            </label>
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            {users.map((user) => (
              <UserAccessCard
                key={user.id}
                user={user}
                organizations={state.organizations}
                onUpdate={updateUser}
              />
            ))}
          </div>

          {users.length === 0 && (
            <div className="surface-card p-8 text-center text-muted-foreground">
              Tidak ada pengguna yang cocok dengan pencarian.
            </div>
          )}
        </div>
      )}
    </AdminPage>
  );
}
