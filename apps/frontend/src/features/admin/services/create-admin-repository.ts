import { getApiMode } from "@/lib/api/runtime";
import { MockAdminRepository } from "./mock-admin-repository";
import type { AdminRepository } from "./admin-repository";

export function createAdminRepository(): AdminRepository {
  if (getApiMode() === "http") throw new Error("HTTP AdminRepository diaktifkan pada Phase 8 setelah Frontend Preview Approval.");
  return new MockAdminRepository();
}
