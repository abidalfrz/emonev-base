import type { ReviewAction, ReviewCommand, ReviewItem } from "../domain/types";
import type { ReviewRepository } from "./review-repository";

const endpoint: Record<ReviewAction, string> = {
  START_REVIEW: "start-review",
  REQUEST_REVISION: "request-revision",
  VERIFY: "verify",
  REOPEN: "reopen",
};

export class HttpReviewRepository implements ReviewRepository {
  constructor(private readonly baseUrl: string) {}
  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, { credentials: "include", headers: { "Content-Type": "application/json", ...init?.headers }, ...init });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? "Permintaan API gagal.");
    return body.data as T;
  }
  async list() { return this.request<ReviewItem[]>("/monitoring-items?fiscalYear=2026"); }
  async get(id: string) { return this.request<ReviewItem>(`/monitoring-items/${id}`); }
  async transition(id: string, action: ReviewAction, command: ReviewCommand) {
    const body = action === "VERIFY" ? { confirmation: command.confirmation, note: command.note } : action === "START_REVIEW" ? undefined : { reason: command.reason };
    return this.request<ReviewItem>(`/submissions/${id}/${endpoint[action]}`, { method: "POST", body: body ? JSON.stringify(body) : undefined });
  }
  async reset() { return this.list(); }
}
