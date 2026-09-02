import { OrganizationDetailView } from "@/features/review/components/organization-detail-view";
import { normalizeOrganizationNavigationOrigin } from "@/features/review/domain/organization-navigation";

export default async function OrganizationDetailPage({
  params,
  searchParams,
}: PageProps<"/pimpinan/organizations/[id]">) {
  const { id } = await params;
  const { from } = await searchParams;

  return (
    <OrganizationDetailView
      id={id}
      origin={normalizeOrganizationNavigationOrigin(from)}
    />
  );
}
