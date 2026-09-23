"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type {
  AdminBudget,
  AdminOrganization,
  AdminPeriod,
  AdminTarget,
  BudgetCreateInput,
  FiscalYear,
  MasterRecord,
  SeverityThreshold,
  TargetCreateInput,
} from "@/features/admin/domain/types";
import { createAdminRepository } from "@/features/admin/services/create-admin-repository";

interface PlanningState {
  targets: AdminTarget[];
  budgets: AdminBudget[];
  thresholds: SeverityThreshold[];
  organizations: AdminOrganization[];
  fiscalYears: FiscalYear[];
  periods: AdminPeriod[];
  masterRecords: MasterRecord[];
}

interface PlanningContextValue {
  state: PlanningState | null;
  loading: boolean;
  error: string | null;
  createTarget(input: TargetCreateInput): Promise<void>;
  createBudget(input: BudgetCreateInput): Promise<void>;
  updateTarget(
    id: string,
    expectedVersion: number,
    value: number,
    reason: string,
  ): Promise<void>;
  reviseBudget(
    id: string,
    expectedVersion: number,
    amount: number,
    reason: string,
  ): Promise<void>;
  saveThreshold(
    id: string,
    expectedVersion: number,
    warningGap: number,
    criticalGap: number,
    effectiveFrom: string,
    reason: string,
  ): Promise<void>;
}

const PlanningContext = createContext<PlanningContextValue | null>(null);

function selectPlanningState(state: {
  targets: AdminTarget[];
  budgets: AdminBudget[];
  thresholds: SeverityThreshold[];
  organizations: AdminOrganization[];
  fiscalYears: FiscalYear[];
  periods: AdminPeriod[];
  masterRecords: MasterRecord[];
}): PlanningState {
  return {
    targets: state.targets,
    budgets: state.budgets,
    thresholds: state.thresholds,
    organizations: state.organizations,
    fiscalYears: state.fiscalYears,
    periods: state.periods,
    masterRecords: state.masterRecords,
  };
}

export function PlanningProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(
    () => createAdminRepository({ includeImports: false }),
    [],
  );
  const [state, setState] = useState<PlanningState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    repository
      .getState()
      .then((data) => {
        if (active) setState(selectPlanningState(data));
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Data perencanaan gagal dimuat.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [repository]);

  const run = useCallback(async (operation: () => ReturnType<typeof repository.getState>) => {
    setError(null);
    try {
      const next = await operation();
      setState(selectPlanningState(next));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Perubahan perencanaan gagal diproses.",
      );
      throw reason;
    }
  }, [repository]);

  const value = useMemo<PlanningContextValue>(
    () => ({
      state,
      loading,
      error,
      createTarget: (input) => run(() => repository.createTarget(input)),
      createBudget: (input) => run(() => repository.createBudget(input)),
      updateTarget: (id, version, targetValue, reason) =>
        run(() => repository.updateTarget(id, version, targetValue, reason)),
      reviseBudget: (id, version, amount, reason) =>
        run(() => repository.reviseBudget(id, version, amount, reason)),
      saveThreshold: (id, version, warning, critical, effectiveFrom, reason) =>
        run(() => repository.saveThreshold(
          id,
          version,
          warning,
          critical,
          effectiveFrom,
          reason,
        )),
    }),
    [error, loading, repository, run, state],
  );

  return (
    <PlanningContext.Provider value={value}>
      {children}
    </PlanningContext.Provider>
  );
}

export function usePlanning() {
  const value = useContext(PlanningContext);
  if (!value) {
    throw new Error("usePlanning harus digunakan di dalam PlanningProvider.");
  }
  return value;
}
