import { ReviewQueueView } from "@/features/review/components/review-queue-view";

const validTabs = ["pending", "resubmitted", "verified"] as const;

export default async function ReviewQueuePage({ searchParams }: PageProps<"/pimpinan/review">) {
  const values = await searchParams;
  const tab = typeof values.tab === "string" && validTabs.includes(values.tab as (typeof validTabs)[number]) ? values.tab as (typeof validTabs)[number] : "pending";
  return <ReviewQueueView tab={tab} organizationId={typeof values.organization === "string" ? values.organization : ""} scenario={typeof values.scenario === "string" ? values.scenario : undefined} />;
}
