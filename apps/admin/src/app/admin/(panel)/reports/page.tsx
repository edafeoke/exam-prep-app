import type { Metadata } from 'next';
import Link from 'next/link';
import { examNames, type AdminReport } from '@exam-prep/shared-types';
import { formatMoney } from '@/components/admin/format';
import { Table } from '@/components/admin/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { callApi } from '@/lib/session';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Reports' };
export const dynamic = 'force-dynamic';

const shortDay = new Intl.DateTimeFormat('en-NG', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const monthName = new Intl.DateTimeFormat('en-NG', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="font-display text-4xl">{value}</CardTitle>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardHeader>
    </Card>
  );
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const days = (await searchParams).days ?? '30';
  const report = await callApi<AdminReport>(
    `admin/reports?days=${encodeURIComponent(days)}`,
    { auth: true },
  );
  const peak = Math.max(1, ...report.signupsByDay.map(({ count }) => count));
  const examTotal = Math.max(1, report.totals.students);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Reports</h1>
          <p className="mt-2 text-muted-foreground">
            Accounts, Premium, payments, challenges and study. Practice and
            mocks count once a signed-in student’s phone is back online; guests’
            results stay on their phones.
          </p>
        </div>
        <nav
          aria-label="Period"
          className="flex gap-1 rounded-lg border bg-card p-1 text-sm"
        >
          {[7, 30, 90].map((value) => (
            <Link
              key={value}
              href={`/admin/reports?days=${value}`}
              aria-current={report.days === value ? 'page' : undefined}
              className={cn(
                'rounded-md px-3 py-1.5',
                report.days === value
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted',
              )}
            >
              {value} days
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Students"
          value={report.totals.students}
          hint={`${report.totals.newStudents} joined in the last ${report.days} days`}
        />
        <Stat
          label="Premium now"
          value={report.totals.premiumNow}
          hint="Paying, given by an admin, or on the free trial"
        />
        <Stat
          label="Paying now"
          value={report.totals.payingNow}
          hint={`${report.totals.grantedNow} given by an admin`}
        />
        <Stat
          label="On the free trial"
          value={report.totals.onTrial}
          hint="First 14 days after joining"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New students per day</CardTitle>
          <CardDescription>
            Last {report.days} days, by the day they joined (UTC).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className="flex h-40 items-end gap-px"
            role="img"
            aria-label={`New students per day, highest ${peak}`}
          >
            {report.signupsByDay.map(({ day, count }) => (
              <div
                key={day}
                title={`${shortDay.format(new Date(day))}: ${count}`}
                className="flex-1 rounded-t-sm bg-primary/80 hover:bg-primary"
                style={{
                  height: `${Math.max(count ? 4 : 1, (count / peak) * 100)}%`,
                  opacity: count ? 1 : 0.25,
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>
              {shortDay.format(new Date(report.signupsByDay[0]!.day))}
            </span>
            <span>
              Most in a day:{' '}
              {peak === 1 && !report.totals.newStudents ? 0 : peak}
            </span>
            <span>Today</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Students by exam</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {report.studentsByExam.length === 0 && (
              <p className="text-sm text-muted-foreground">No students yet.</p>
            )}
            {report.studentsByExam.map(({ exam, count }) => (
              <div key={exam ?? 'none'} className="flex flex-col gap-1">
                <div className="flex justify-between text-sm">
                  <span>{exam ? examNames[exam] : 'Not chosen yet'}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {count}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: `${(count / examTotal) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Friend challenges</CardTitle>
            <CardDescription>
              Started in the last {report.days} days.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-4 text-center">
            {[
              ['Started', report.challenges.created],
              ['Finished', report.challenges.finished],
              ['Players', report.challenges.players],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="font-display text-3xl">{value}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Study on phones</CardTitle>
            <CardDescription>
              Finished in the last {report.days} days by signed-in students, on
              app builds from December 2026 onwards.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-center sm:grid-cols-4">
            {[
              ['Practice sets', report.study.practiceSets],
              ['Mocks', report.study.mocks],
              ['Students', report.study.students],
              ['Average mock score', report.study.mockAverage === null ? '—' : `${report.study.mockAverage}%`],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="font-display text-3xl">{value}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Money received</h2>
        <p className="text-sm text-muted-foreground">
          Successful payments over the last 12 months, before Paystack fees.
          Refunded payments are left out.
        </p>
        <Table
          head={['Month', 'Payments', 'Amount']}
          empty={report.revenueByMonth.length === 0}
        >
          {report.revenueByMonth.map((row) => (
            <tr key={`${row.month}-${row.currency}`}>
              <td>{monthName.format(new Date(`${row.month}-01T00:00:00Z`))}</td>
              <td className="tabular-nums">{row.payments}</td>
              <td className="tabular-nums">
                {formatMoney(row.amountMinor, row.currency)}
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}
