import { DashboardPreview } from "@/features/dashboard/components/dashboard-preview";
import { mockDashboardService } from "@/features/dashboard/services/dashboard-service";
export default async function Page() { return <DashboardPreview data={await mockDashboardService.getDashboard("SATKER")} />; }
