import { MonitoringDetailView } from "@/features/monitoring/components/monitoring-detail-view";

export default async function MonitoringDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MonitoringDetailView id={id} />;
}
