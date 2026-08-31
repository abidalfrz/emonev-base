import { afterEach, describe, expect, it, vi } from "vitest";

import { HttpReviewRepository } from "./http-review-repository";
import { MockReviewRepository } from "./mock-review-repository";
import { createReviewRepository } from "./create-review-repository";

afterEach(() => vi.unstubAllEnvs());

describe("review repository selection", () => {
  it("menggunakan mock pada preview", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "mock");
    expect(createReviewRepository()).toBeInstanceOf(MockReviewRepository);
  });
  it("menyediakan HTTP adapter untuk phase integrasi", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "http");
    expect(createReviewRepository()).toBeInstanceOf(HttpReviewRepository);
  });
});
