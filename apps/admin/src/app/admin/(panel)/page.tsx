import { DashboardData } from '@/components/dashboard-data';

export default function Dashboard() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl sm:text-5xl">Overview</h1>
      <DashboardData />
    </div>
  );
}
