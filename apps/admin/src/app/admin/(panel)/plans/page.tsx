import type { Metadata } from 'next';
import type { AdminPlan } from '@exam-prep/shared-types';
import { PlanForm } from '@/components/admin/billing-forms';
import { formatMoney } from '@/components/admin/format';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Plans and prices' };
export const dynamic = 'force-dynamic';

export default async function PlansPage() {
  const plans = await callApi<AdminPlan[]>('admin/plans', { auth: true });
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Plans and prices</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          The website shows plans that are on sale. A change applies to new
          checkouts only: people who already paid keep what they bought.
          Plans can be hidden but not deleted. Every change is logged.
        </p>
      </div>
      {plans.map((plan) => (
        <Card key={plan.id}>
          <CardHeader>
            <CardTitle>
              {plan.name} · {formatMoney(plan.amountMinor, plan.currency)}
              {!plan.active && <span className="ml-2 text-sm font-normal text-muted-foreground">(hidden)</span>}
            </CardTitle>
            <CardDescription className="font-mono">{plan.id}</CardDescription>
          </CardHeader>
          <CardContent>
            <PlanForm plan={plan} />
          </CardContent>
        </Card>
      ))}
      <Card>
        <CardHeader>
          <CardTitle>New plan</CardTitle>
        </CardHeader>
        <CardContent>
          <PlanForm />
        </CardContent>
      </Card>
    </div>
  );
}
