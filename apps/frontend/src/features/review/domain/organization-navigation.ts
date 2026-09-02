export type OrganizationNavigationOrigin = "dashboard" | "organizations";

export function normalizeOrganizationNavigationOrigin(
  value: string | string[] | undefined,
): OrganizationNavigationOrigin {
  return value === "dashboard" ? "dashboard" : "organizations";
}

export function buildOrganizationDetailHref(
  organizationId: string,
  origin: OrganizationNavigationOrigin,
) {
  return `/pimpinan/organizations/${encodeURIComponent(organizationId)}?from=${origin}`;
}

export function getOrganizationReturnLink(origin: OrganizationNavigationOrigin) {
  return origin === "dashboard"
    ? { href: "/pimpinan", label: "Kembali ke Dashboard" }
    : { href: "/pimpinan/organizations", label: "Seluruh OPD" };
}
