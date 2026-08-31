"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { ReviewAction, ReviewCommand, ReviewItem } from "../domain/types";
import { createReviewRepository } from "../services/create-review-repository";

interface ReviewContextValue {
  items: ReviewItem[];
  loading: boolean;
  error: string | null;
  getItem: (id: string) => ReviewItem | undefined;
  transition: (id: string, action: ReviewAction, command: ReviewCommand) => Promise<ReviewItem>;
  reset: () => Promise<void>;
}

const ReviewContext = createContext<ReviewContextValue | null>(null);

export function ReviewProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(() => createReviewRepository(), []);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { let active = true; repository.list().then((data) => { if (active) setItems(data); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Data review gagal dimuat."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [repository]);
  const transition = useCallback(async (id: string, action: ReviewAction, command: ReviewCommand) => {
    const next = await repository.transition(id, action, command);
    setItems((current) => current.map((item) => item.id === next.id ? next : item));
    return next;
  }, [repository]);
  const value = useMemo<ReviewContextValue>(() => ({
    items, loading, error,
    getItem: (id) => items.find((item) => item.id === id || item.code === id || item.submissionId === id),
    transition,
    reset: async () => { setItems(await repository.reset()); setError(null); },
  }), [error, items, loading, repository, transition]);
  return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>;
}

export function useReview() {
  const value = useContext(ReviewContext);
  if (!value) throw new Error("useReview harus digunakan di dalam ReviewProvider.");
  return value;
}
