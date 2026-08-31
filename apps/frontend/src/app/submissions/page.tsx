import { SubmissionHistoryView } from "@/features/monitoring/components/submission-history-view";
type SearchParams = Promise<{ q?: string; status?: string; periodId?: string; scenario?: string }>;
export default async function Page({ searchParams }: { searchParams: SearchParams }) { const params = await searchParams; return <SubmissionHistoryView query={params.q} status={params.status} periodId={params.periodId} scenario={params.scenario} />; }
