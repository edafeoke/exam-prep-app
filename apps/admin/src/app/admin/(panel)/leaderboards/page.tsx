import type { Metadata } from 'next';
import Link from 'next/link';
import {
  examNames,
  examSlugs,
  type AdminLeaderboardRow,
} from '@exam-prep/shared-types';
import { ReasonButton } from '@/components/admin/section-forms';
import { Table } from '@/components/admin/table';
import { callApi } from '@/lib/session';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Leaderboards' };
export const dynamic = 'force-dynamic';

export default async function LeaderboardsPage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string; period?: string }>;
}) {
  const params = await searchParams;
  const exam = examSlugs.find((slug) => slug === params.exam) ?? '';
  const period = params.period === 'all' ? 'all' : 'week';
  const link = (next: { exam?: string; period?: string }) =>
    `/admin/leaderboards?${new URLSearchParams({ exam: next.exam ?? exam, period: next.period ?? period })}`;
  const rows = await callApi<AdminLeaderboardRow[]>(
    `admin/leaderboards?${new URLSearchParams({ exam, period })}`,
    { auth: true },
  );
  const chip = (active: boolean) =>
    cn(
      'rounded-full border px-3 py-1 text-sm',
      active
        ? 'border-primary bg-primary text-primary-foreground'
        : 'hover:bg-muted',
    );
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Leaderboards</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Points are correct answers in friend challenges and weekly quizzes
          students finished. Only admins see this list; the app doesn’t show a
          public leaderboard yet. Reset a name that’s rude or shares personal
          details.
        </p>
      </div>
      <nav aria-label="Filter leaderboard" className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Link
            href={link({ period: 'week' })}
            aria-current={period === 'week' ? 'true' : undefined}
            className={chip(period === 'week')}
          >
            This week
          </Link>
          <Link
            href={link({ period: 'all' })}
            aria-current={period === 'all' ? 'true' : undefined}
            className={chip(period === 'all')}
          >
            All time
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={link({ exam: '' })}
            aria-current={!exam ? 'true' : undefined}
            className={chip(!exam)}
          >
            Every exam
          </Link>
          {examSlugs.map((slug) => (
            <Link
              key={slug}
              href={link({ exam: slug })}
              aria-current={exam === slug ? 'true' : undefined}
              className={chip(exam === slug)}
            >
              {examNames[slug]}
            </Link>
          ))}
        </div>
      </nav>
      <Table
        head={['Rank', 'Student', 'Points', 'Challenges', 'Weekly quizzes', '']}
        empty={rows.length === 0}
      >
        {rows.map((row) => (
          <tr key={row.student.id}>
            <td className="font-display text-lg tabular-nums">{row.rank}</td>
            <td>
              <Link
                href={`/admin/students/${row.student.id}`}
                className="font-medium text-primary hover:underline"
              >
                {row.student.name}
              </Link>
              <div className="text-xs text-muted-foreground">
                {row.student.email ?? 'No email'}
              </div>
            </td>
            <td className="tabular-nums">{row.points}</td>
            <td className="tabular-nums">{row.challenges}</td>
            <td className="tabular-nums">{row.quizzes}</td>
            <td>
              {row.student.name !== 'Student' && (
                <ReasonButton
                  id={row.student.id}
                  kind="reset-nickname"
                  label="Reset name"
                  confirm="Reset name"
                  note="Their name becomes “Student” everywhere friends see it. Students can’t change their name themselves yet."
                />
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
