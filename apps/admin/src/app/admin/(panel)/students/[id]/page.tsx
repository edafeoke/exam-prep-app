import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { examNames, type AdminStudentDetail } from '@exam-prep/shared-types';
import { GrantForm, ReasonAction, ResetStudentDeviceForm } from '@/components/admin/billing-forms';
import { badgeClass, day, formatMoney, moment } from '@/components/admin/format';
import { Table } from '@/components/admin/table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiError, callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Student' };
export const dynamic = 'force-dynamic';

const actions: Record<string, string> = {
  'premium.grant': 'Gave Premium',
  'premium.revoke': 'Revoked Premium',
  'payment.refund': 'Refunded a payment',
  'student.mobile-device.reset': 'Reset linked phone',
};

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  let data: AdminStudentDetail;
  try {
    data = await callApi<AdminStudentDetail>(`admin/students/${id}`, { auth: true });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const { student } = data;
  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/admin/students" className="text-sm text-muted-foreground hover:underline">← Students</Link>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl">{student.name}</h1>
        <p className="mt-2 text-muted-foreground">
          {student.deleted ? 'Deleted account' : student.email} · {student.exam ? examNames[student.exam] : 'No exam'} ·{' '}
          <span className="font-mono">{student.studentCode ?? '—'}</span> · joined {day(student.createdAt)}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{student.premiumUntil ? `Premium until ${day(student.premiumUntil)}` : 'On the free plan'}</CardTitle>
          <CardDescription>Give Premium for support cases, prizes or partners.</CardDescription>
        </CardHeader>
        {!student.deleted && (
          <CardContent>
            <GrantForm studentId={student.id} />
          </CardContent>
        )}
      </Card>

      {!student.deleted && (
        <Card>
          <CardHeader>
            <CardTitle>Mobile device</CardTitle>
            <CardDescription>Help the student move to a replacement phone.</CardDescription>
          </CardHeader>
          <CardContent><ResetStudentDeviceForm studentId={student.id} /></CardContent>
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Premium periods</h2>
        <Table head={['Plan', 'Source', 'Status', 'From', 'Until', 'Note', '']} empty={data.subscriptions.length === 0}>
          {data.subscriptions.map((item) => (
            <tr key={item.id}>
              <td className="font-medium">{item.planName}</td>
              <td><span className={badgeClass(item.source)}>{item.source}</span></td>
              <td><span className={badgeClass(item.status)}>{item.status}</span></td>
              <td>{day(item.startsAt)}</td>
              <td>{day(item.expiresAt)}</td>
              <td className="max-w-56 text-xs text-muted-foreground">
                {item.revokeReason ? `Revoked: ${item.revokeReason}` : item.note}
              </td>
              <td>{item.status === 'active' && <ReasonAction kind="revoke" id={item.id} studentId={student.id} />}</td>
            </tr>
          ))}
        </Table>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Payments</h2>
        <Table head={['Started', 'Plan', 'Amount', 'Status', 'Paid', 'Reference', '']} empty={data.payments.length === 0}>
          {data.payments.map((payment) => (
            <tr key={payment.id}>
              <td>{moment(payment.createdAt)}</td>
              <td>{payment.planName}</td>
              <td className="tabular-nums">{formatMoney(payment.amountMinor, payment.currency)}</td>
              <td><span className={badgeClass(payment.status)}>{payment.status}</span></td>
              <td>{moment(payment.paidAt)}</td>
              <td className="font-mono text-xs">{payment.reference}</td>
              <td>{payment.status === 'succeeded' && <ReasonAction kind="refund" id={payment.id} studentId={student.id} />}</td>
            </tr>
          ))}
        </Table>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Audit log</h2>
        <Table head={['When', 'Who', 'What', 'Details']} empty={data.audit.length === 0}>
          {data.audit.map((entry) => (
            <tr key={entry.id}>
              <td>{moment(entry.createdAt)}</td>
              <td>{entry.actor ?? 'System'}</td>
              <td>{actions[entry.action] ?? entry.action}</td>
              <td className="text-xs text-muted-foreground">
                {['days', 'note', 'reason', 'reference']
                  .filter((key) => entry.metadata?.[key] !== undefined)
                  .map((key) => `${key}: ${String(entry.metadata![key])}`)
                  .join(' · ')}
              </td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  );
}
