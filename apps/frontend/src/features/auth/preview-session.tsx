"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { previewUsers, type PreviewUser, type Role } from "./domain";

export type SessionStatus = "LOADING" | "AUTHENTICATED" | "ANONYMOUS" | "EXPIRED";
export interface LoginCredentials { identifier: string; password: string; }
export interface LoginResult { ok: boolean; message?: string; role?: Role; }

export const demoAccounts: Record<Role, LoginCredentials> = {
  SATKER: { identifier: "satker@emonev.local", password: "Demo123!" },
  PIMPINAN: { identifier: "pimpinan@emonev.local", password: "Demo123!" },
  ADMIN: { identifier: "admin@emonev.local", password: "Demo123!" },
};

const STORAGE_KEY = "emonev.mock.session.v1";
const apiMode = process.env.NEXT_PUBLIC_API_MODE === "http" ? "http" : "mock";
const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1";

interface PreviewSessionValue {
  role: Role | null;
  user: PreviewUser | null;
  status: SessionStatus;
  isPreview: boolean;
  login: (credentials: LoginCredentials) => Promise<LoginResult>;
  logout: () => void;
  expire: () => void;
}

const PreviewSessionContext = createContext<PreviewSessionValue | null>(null);

function readStoredRole(): Role | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "SATKER" || value === "PIMPINAN" || value === "ADMIN" ? value : null;
  } catch { return null; }
}

function isRole(value: unknown): value is Role { return value === "SATKER" || value === "PIMPINAN" || value === "ADMIN"; }

export function PreviewSessionProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role | null>(null);
  const [status, setStatus] = useState<SessionStatus>("LOADING");

  useEffect(() => {
    let active = true;
    if (apiMode === "http") {
      fetch(`${apiBaseUrl}/auth/me`, { credentials: "include" })
        .then(async (response) => ({ response, body: await response.json() }))
        .then(({ response, body }) => {
          if (!active) return;
          const nextRole = body?.data?.role;
          if (response.ok && isRole(nextRole)) { setRole(nextRole); setStatus("AUTHENTICATED"); }
          else { setRole(null); setStatus("ANONYMOUS"); }
        })
        .catch(() => { if (active) { setRole(null); setStatus("ANONYMOUS"); } });
      return () => { active = false; };
    }
    const timer = window.setTimeout(() => {
      const storedRole = readStoredRole();
      setRole(storedRole);
      setStatus(storedRole ? "AUTHENTICATED" : "ANONYMOUS");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const value = useMemo<PreviewSessionValue>(() => ({
    role,
    user: role ? previewUsers[role] : null,
    status,
    isPreview: apiMode !== "http",
    login: async ({ identifier, password }) => {
      if (apiMode === "http") {
        try {
          const response = await fetch(`${apiBaseUrl}/auth/login`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier, password }) });
          const body = await response.json();
          const nextRole = body?.data?.role;
          if (!response.ok || !isRole(nextRole)) return { ok: false, message: body?.error?.message ?? "Login gagal." };
          setRole(nextRole); setStatus("AUTHENTICATED");
          return { ok: true, role: nextRole };
        } catch { return { ok: false, message: "Backend tidak dapat dihubungi." }; }
      }
      const normalizedIdentifier = identifier.trim().toLowerCase();
      const match = (Object.entries(demoAccounts) as [Role, LoginCredentials][]).find(([, account]) => account.identifier === normalizedIdentifier && account.password === password);
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      if (!match) return { ok: false, message: "Email/username atau password tidak sesuai." };
      const [nextRole] = match;
      window.localStorage.setItem(STORAGE_KEY, nextRole); setRole(nextRole); setStatus("AUTHENTICATED");
      return { ok: true, role: nextRole };
    },
    logout: () => {
      if (apiMode === "http") void fetch(`${apiBaseUrl}/auth/logout`, { method: "POST", credentials: "include" });
      else window.localStorage.removeItem(STORAGE_KEY);
      setRole(null); setStatus("ANONYMOUS");
    },
    expire: () => {
      if (apiMode !== "http") window.localStorage.removeItem(STORAGE_KEY);
      setRole(null); setStatus("EXPIRED");
    },
  }), [role, status]);
  return <PreviewSessionContext.Provider value={value}>{children}</PreviewSessionContext.Provider>;
}

export function usePreviewSession() {
  const value = useContext(PreviewSessionContext);
  if (!value) throw new Error("usePreviewSession harus digunakan di dalam PreviewSessionProvider.");
  return value;
}
