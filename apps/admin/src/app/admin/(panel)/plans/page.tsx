import type { Metadata } from 'next';
import type { AdminPlan, AdminPlanChange, AdminPlanField } from '@exam-prep/shared-types';
import { PlanForm } from '@/components/admin/billing-forms';
import { formatMoney, moment } from '@/components/admin/format';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Plans and prices' };
export const dynamic = 'force-dynamic';

const fieldNames: Record<AdminPlanField, string> = {
  name: 'Name',
  description: 'Description',
  days: 'Length',
  amountMinor: 'Price',
  active: 'On sale',
  sortOrder: 'Order',
};

function shown(field: AdminPlanField, value: string | number | boolean | null, currency: string) {
  if (value === null) return '—';
  if (field === 'amountMinor') return formatMoney(Number(value), currency);
  if (field === 'days') return `${value} days`;
  if (field === 'active') return value ? 'Yes' : 'No (hidden)';
  return String(value);
}

export default async function PlansPage() {
  const [plans, history] = await Promise.all([
    callApi<AdminPlan[]>('admin/plans', { auth: true }),
    callApi<AdminPlanChange[]>('admin/plans/history', { auth: true }),
  ]);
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
      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
          <CardDescription>The last 100 changes to plans, newest first.</CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No plan changes yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">When</th>
                    <th className="py-2 pr-4 font-medium">Plan</th>
                    <th className="py-2 pr-4 font-medium">What changed</th>
                    <th className="py-2 font-medium">By</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((entry) => (
                    <tr key={entry.id} className="border-t align-top">
                      <td className="py-2 pr-4 whitespace-nowrap">{moment(entry.createdAt)}</td>
                      <td className="py-2 pr-4">
                        {entry.planName}
                        <div className="font-mono text-xs text-muted-foreground">{entry.planId}</div>
                      </td>
                      <td className="py-2 pr-4">
                        {entry.kind === 'created' && <div className="font-medium">Created</div>}
                        {entry.changes.length === 0 && entry.kind === 'changed' && (
                          <span className="text-muted-foreground">Saved with no changes</span>
                        )}
                        <ul className="flex flex-col gap-0.5">
                          {entry.changes.map((change) => (
                            <li key={change.field}>
                              <span className="text-muted-foreground">{fieldNames[change.field]}:</span>{' '}
                              {entry.kind === 'changed' && (
                                <>
                                  <span className="line-through decoration-muted-foreground/60">
                                    {shown(change.field, change.from, entry.currency)}
                                  </span>{' '}
                                  →{' '}
                                </>
                              )}
                              {shown(change.field, change.to, entry.currency)}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="py-2 text-muted-foreground">{entry.actor ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
