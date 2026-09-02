import { describe, expect, it } from "vitest";

import {
  buildOrganizationDetailHref,
  getOrganizationReturnLink,
  normalizeOrganizationNavigationOrigin,
} from "./organization-navigation";

describe("organization navigation", () => {
  it("returns to the dashboard when the detail was opened from the dashboard", () => {
    const origin = normalizeOrganizationNavigationOrigin("dashboard");

    expect(buildOrganizationDetailHref("dinas-kesehatan", origin)).toBe(
      "/pimpinan/organizations/dinas-kesehatan?from=dashboard",
    );
    expect(getOrganizationReturnLink(origin)).toEqual({
      href: "/pimpinan",
      label: "Kembali ke Dashboard",
    });
  });

  it("returns to Monitoring OPD when opened from the organization list", () => {
    const origin = normalizeOrganizationNavigationOrigin("organizations");

    expect(getOrganizationReturnLink(origin)).toEqual({
      href: "/pimpinan/organizations",
      label: "Seluruh OPD",
    });
  });

  it("uses Monitoring OPD as the safe fallback for missing or invalid origins", () => {
    expect(normalizeOrganizationNavigationOrigin(undefined)).toBe("organizations");
    expect(normalizeOrganizationNavigationOrigin("unknown")).toBe("organizations");
    expect(normalizeOrganizationNavigationOrigin(["dashboard"])).toBe("organizations");
  });
});
