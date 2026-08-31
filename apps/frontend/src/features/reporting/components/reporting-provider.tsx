"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Role } from "@/features/auth/domain";
import type { ReportFilter, ReportFormat } from "../domain/types";
import { createReportingRepository } from "../services/create-reporting-repository";
import type { ReportingState } from "../services/reporting-repository";
interface Value { state: ReportingState | null; loading: boolean; error: string | null; generate(role: Role, official: boolean, format: ReportFormat, filter: ReportFilter): Promise<void>; }
const Context = createContext<Value | null>(null);
export function ReportingProvider({ children }: { children: ReactNode }) { const repository = useMemo(() => createReportingRepository(), []); const [state, setState] = useState<ReportingState | null>(null); const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(true); useEffect(() => { let active = true; repository.getState().then((next) => { if (active) setState(next); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Laporan gagal dimuat."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [repository]); const value = useMemo<Value>(() => ({ state, loading, error, generate: async (role, official, format, filter) => { setError(null); try { setState(await repository.generate({ role, official, format, filter })); } catch (reason) { setError(reason instanceof Error ? reason.message : "Laporan gagal dibuat."); throw reason; } } }), [error, loading, repository, state]); return <Context.Provider value={value}>{children}</Context.Provider>; }
export function useReporting() { const value = useContext(Context); if (!value) throw new Error("useReporting harus berada dalam ReportingProvider."); return value; }
