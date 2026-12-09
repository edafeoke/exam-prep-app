import type { Metadata } from 'next';
import Link from 'next/link';
import {
  examNames,
  examSlugs,
  type AdminChallenge,
  type AdminPage,
} from '@exam-prep/shared-types';
import { badgeClass, moment } from '@/components/admin/format';
import { ReasonButton } from '@/components/admin/section-forms';
import { Pager, Table, pageParam } from '@/components/admin/table';
import { callApi } from '@/lib/session';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Challenges' };
export const dynamic = 'force-dynamic';

const states = [
  ['', 'All'],
  ['waiting', 'Waiting for a friend'],
  ['playing', 'Playing'],
  ['finished', 'Finished'],
  ['expired', 'Expired'],
] as const;
const stateTone = {
  waiting: 'pending',
  playing: 'grant',
  finished: 'active',
  expired: 'expired',
} as const;

export default async function ChallengesPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; exam?: string; page?: string }>;
}) {
  const params = await searchParams;
  const state = states.some(([value]) => value === params.state)
    ? (params.state ?? '')
    : '';
  const exam = examSlugs.find((slug) => slug === params.exam) ?? '';
  const page = pageParam(params.page);
  const link = (next: { state?: string; exam?: string; page?: number }) =>
    `/admin/challenges?${new URLSearchParams({
      state: next.state ?? state,
      exam: next.exam ?? exam,
      page: String(next.page ?? 1),
    })}`;
  const data = await callApi<AdminPage<AdminChallenge>>(
    `admin/challenges?${new URLSearchParams({ state, exam, page: String(page) })}`,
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
        <h1 className="font-display text-4xl sm:text-5xl">Challenges</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Friend challenges started in the app. A Premium student starts one and
          shares the code; friends have three days to play. Close one if it’s
          being misused.
        </p>
      </div>
      <nav aria-label="Filter challenges" className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {states.map(([value, label]) => (
            <Link
              key={value}
              href={link({ state: value })}
              aria-current={state === value ? 'true' : undefined}
              className={chip(state === value)}
            >
              {label}
            </Link>
          ))}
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
        head={['Code', 'Exam', 'Players and scores', 'State', 'Started', '']}
        empty={data.items.length === 0}
      >
        {data.items.map((challenge) => (
          <tr key={challenge.id}>
            <td className="font-mono text-xs">{challenge.code ?? '—'}</td>
            <td>{examNames[challenge.exam]}</td>
            <td>
              <ul className="flex flex-col gap-0.5">
                {challenge.players.map((player) => (
                  <li key={player.id}>
                    <Link
                      href={`/admin/students/${player.id}`}
                      className="text-primary hover:underline"
                    >
                      {player.name}
                    </Link>
                    {player.id === challenge.creator.id && (
                      <span className="text-xs text-muted-foreground">
                        {' '}
                        (started it)
                      </span>
                    )}
                    <span className="text-muted-foreground">
                      {' '}
                      ·{' '}
                      {player.finished
                        ? `${player.score}/${challenge.questions}`
                        : 'not played'}
                    </span>
                  </li>
                ))}
              </ul>
            </td>
            <td>
              <span className={badgeClass(stateTone[challenge.state])}>
                {challenge.state}
              </span>
            </td>
            <td>
              {moment(challenge.createdAt)}
              {(challenge.state === 'waiting' ||
                challenge.state === 'playing') && (
                <div className="text-xs text-muted-foreground">
                  Ends {moment(challenge.expiresAt)}
                </div>
              )}
            </td>
            <td>
              {(challenge.state === 'waiting' ||
                challenge.state === 'playing') && (
                <ReasonButton
                  id={challenge.id}
                  kind="close-challenge"
                  label="Close"
                  confirm="Close challenge"
                  note="Ends it now for every player. Scores already played are kept."
                />
              )}
            </td>
          </tr>
        ))}
      </Table>
      <Pager
        page={page}
        total={data.total}
        href={(next) => link({ page: next })}
      />
    </div>
  );
}
