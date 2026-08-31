import { OrganizationDetailView } from "@/features/review/components/organization-detail-view";

export default async function OrganizationDetailPage({ params }: PageProps<"/pimpinan/organizations/[id]">) {
  const { id } = await params;
  return <OrganizationDetailView id={id} />;
}
