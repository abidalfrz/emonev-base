import { reviewFixtures } from "../data/mock-review";
import { applyPimpinanTransition } from "../domain/policy";
import type { ReviewAction, ReviewCommand, ReviewItem } from "../domain/types";
import { DomainPreviewError } from "@/features/monitoring/domain/policy";
import type { ReviewRepository } from "./review-repository";

const storageKey = "e-monev:pimpinan-review:v1";
const cloneFixtures = () => structuredClone(reviewFixtures);

export class MockReviewRepository implements ReviewRepository {
  private items = cloneFixtures();

  constructor() {
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        try { this.items = JSON.parse(stored) as ReviewItem[]; } catch { window.localStorage.removeItem(storageKey); }
      }
    }
  }

  private persist() { if (typeof window !== "undefined") window.localStorage.setItem(storageKey, JSON.stringify(this.items)); }
  private find(id: string) { return this.items.find((item) => item.id === id || item.code === id || item.submissionId === id); }
  async list() { return structuredClone(this.items); }
  async get(id: string) { const item = this.find(id); return item ? structuredClone(item) : null; }
  async transition(id: string, action: ReviewAction, command: ReviewCommand) {
    const item = this.find(id);
    if (!item) throw new DomainPreviewError("RESOURCE_NOT_FOUND", "Submission tidak ditemukan.");
    const next = applyPimpinanTransition(item, action, command);
    this.items = this.items.map((entry) => entry.id === next.id ? next : entry);
    this.persist();
    return structuredClone(next);
  }
  async reset() { this.items = cloneFixtures(); this.persist(); return structuredClone(this.items); }
}
