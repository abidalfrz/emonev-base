import { getApiMode } from "@/lib/api/runtime";

import { HttpReviewRepository } from "./http-review-repository";
import { MockReviewRepository } from "./mock-review-repository";
import type { ReviewRepository } from "./review-repository";

export function createReviewRepository(): ReviewRepository {
  return getApiMode() === "http"
    ? new HttpReviewRepository(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080")
    : new MockReviewRepository();
}
