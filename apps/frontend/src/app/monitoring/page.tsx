import { MonitoringListView } from "@/features/monitoring/components/monitoring-list-view";

type SearchParams = Promise<{
  q?: string;
  status?: string;
  fiscalYear?: string;
  periodId?: string;
  scenario?: string;
  actionable?: string;
}>;

export default async function MonitoringPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <MonitoringListView
      actionable={params.actionable === "1"}
      fiscalYear={params.fiscalYear}
      periodId={params.periodId}
      query={params.q}
      scenario={params.scenario}
      status={params.status}
    />
  );
}
