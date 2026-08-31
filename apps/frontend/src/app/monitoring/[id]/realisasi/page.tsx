import { RealizationPageView } from "@/features/monitoring/components/realization-page-view";

export default async function RealizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RealizationPageView id={id} />;
}
