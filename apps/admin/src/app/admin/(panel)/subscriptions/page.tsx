import type { Metadata } from 'next';
import Link from 'next/link';
import type { AdminPage, AdminSubscription } from '@exam-prep/shared-types';
import { badgeClass, day } from '@/components/admin/format';
import { Pager, Table, pageParam } from '@/components/admin/table';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Subscriptions' };
export const dynamic = 'force-dynamic';

export default async function SubscriptionsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageParam((await searchParams).page);
  const data = await callApi<AdminPage<AdminSubscription>>(`admin/subscriptions?page=${page}`, { auth: true });
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Subscriptions</h1>
        <p className="mt-2 text-muted-foreground">Every Premium period, paid or given. Open a student to give or revoke Premium.</p>
      </div>
      <Table head={['Student', 'Plan', 'Source', 'Status', 'From', 'Until']} empty={data.items.length === 0}>
        {data.items.map((item) => (
          <tr key={item.id}>
            <td>
              {item.student && (
                <Link href={`/admin/students/${item.student.id}`} className="font-medium text-primary hover:underline">{item.student.name}</Link>
              )}
              <div className="text-xs text-muted-foreground">{item.student?.email}</div>
            </td>
            <td>{item.planName}</td>
            <td><span className={badgeClass(item.source)}>{item.source}</span></td>
            <td><span className={badgeClass(item.status)}>{item.status}</span></td>
            <td>{day(item.startsAt)}</td>
            <td>{day(item.expiresAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} total={data.total} href={(next) => `/admin/subscriptions?page=${next}`} />
    </div>
  );
}
