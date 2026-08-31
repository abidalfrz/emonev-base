import { PimpinanDashboardView } from "@/features/review/components/pimpinan-dashboard-view";

export default async function PimpinanPage({ searchParams }: PageProps<"/pimpinan">) {
  const { scenario } = await searchParams;
  return <PimpinanDashboardView scenario={typeof scenario === "string" ? scenario : undefined} />;
}
