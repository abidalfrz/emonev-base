import { ReviewDetailView } from "@/features/review/components/review-detail-view";

export default async function ReviewDetailPage({ params, searchParams }: PageProps<"/pimpinan/review/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <ReviewDetailView id={id} scenario={typeof query.scenario === "string" ? query.scenario : undefined} />;
}
