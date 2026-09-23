import { getApiMode } from "@/lib/api/runtime";
import { HttpAdminRepository } from "./http-admin-repository";
import { MockAdminRepository } from "./mock-admin-repository";
import type { AdminRepository } from "./admin-repository";

export function createAdminRepository(options: { includeImports?: boolean } = {}): AdminRepository {
  return getApiMode() === "http"
    ? new HttpAdminRepository(
        process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1",
        options.includeImports ?? true,
      )
    : new MockAdminRepository();
}
