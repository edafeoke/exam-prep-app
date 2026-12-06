import type { Metadata } from 'next';
import Link from 'next/link';
import type { AdminPage, AdminPayment } from '@exam-prep/shared-types';
import { ReasonAction } from '@/components/admin/billing-forms';
import { badgeClass, formatMoney, moment } from '@/components/admin/format';
import { Pager, Table, pageParam } from '@/components/admin/table';
import { cn } from '@/lib/utils';

import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Payments' };
export const dynamic = 'force-dynamic';

const filters = [
  { value: '', label: 'All' },
  { value: 'succeeded', label: 'Succeeded' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
  { value: 'refunded', label: 'Refunded' },
];

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const params = await searchParams;
  const status = filters.some(({ value }) => value === params.status) ? params.status! : '';
  const page = pageParam(params.page);
  const data = await callApi<AdminPage<AdminPayment>>(
    `admin/payments?${new URLSearchParams({ status, page: String(page) })}`,
    { auth: true },
  );
  const link = (next: { status?: string; page?: number }) =>
    `/admin/payments?${new URLSearchParams({ status: next.status ?? status, page: String(next.page ?? 1) })}`;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Payments</h1>
        <p className="mt-2 text-muted-foreground">
          Paystack checkouts. Pending ones that never finish are abandoned checkouts; no money was taken.
        </p>
      </div>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {filters.map((filter) => (
          <Link
            key={filter.value}
            href={link({ status: filter.value })}
            aria-current={filter.value === status ? 'page' : undefined}
            className={cn(
              'rounded-full border px-3 py-1 text-sm',
              filter.value === status ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
            )}
          >
            {filter.label}
          </Link>
        ))}
      </nav>
      <Table head={['Started', 'Student', 'Plan', 'Amount', 'Status', 'Reference', '']} empty={data.items.length === 0}>
        {data.items.map((payment) => (
          <tr key={payment.id}>
            <td>{moment(payment.createdAt)}</td>
            <td>
              <Link href={`/admin/students/${payment.student.id}`} className="font-medium text-primary hover:underline">{payment.student.name}</Link>
              <div className="text-xs text-muted-foreground">{payment.student.email}</div>
            </td>
            <td>{payment.planName}</td>
            <td className="tabular-nums">{formatMoney(payment.amountMinor, payment.currency)}</td>
            <td><span className={badgeClass(payment.status)}>{payment.status}</span></td>
            <td className="font-mono text-xs">{payment.reference}</td>
            <td>{payment.status === 'succeeded' && <ReasonAction kind="refund" id={payment.id} studentId={payment.student.id} />}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} total={data.total} href={(next) => link({ page: next })} />
    </div>
  );
}
