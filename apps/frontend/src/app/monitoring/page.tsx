import { MonitoringListView } from "@/features/monitoring/components/monitoring-list-view";

type SearchParams = Promise<{ q?: string; status?: string; fiscalYear?: string; periodId?: string; scenario?: string }>;

export default async function MonitoringPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return <MonitoringListView query={params.q} status={params.status} fiscalYear={params.fiscalYear} periodId={params.periodId} scenario={params.scenario} />;
}
