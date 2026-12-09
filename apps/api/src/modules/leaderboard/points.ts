import type { ExamSlug } from '@exam-prep/shared-types';
import type { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import { rankPlayers } from '../admin/rules';

export interface PlayerPoints {
  id: string;
  email: string | null;
  nickname: string;
  publicName: string | null;
  optedIn: boolean;
  points: number;
  challenges: number;
  quizzes: number;
  /** Friend challenges and weekly quizzes together. */
  played: number;
}

const userSelect = {
  id: true,
  email: true,
  profile: {
    select: { nickname: true, publicName: true, leaderboardOptIn: true },
  },
} satisfies Prisma.UserSelect;

/**
 * Points: correct answers in friend challenges each student finished and in
 * weekly quizzes they finished. With `since`, only challenges and quizzes
 * that started from then count.
 */
export async function collectPoints(
  database: PrismaService,
  exam: ExamSlug | undefined,
  since: Date | undefined,
): Promise<PlayerPoints[]> {
  const [challenges, quizzes] = await Promise.all([
    database.challengeParticipant.findMany({
      where: {
        finishedAt: { not: null },
        challenge: {
          ...(exam && { exam: { slug: exam } }),
          ...(since && { createdAt: { gte: since } }),
        },
        user: { deletedAt: null },
      },
      select: { score: true, user: { select: userSelect } },
    }),
    database.quizAttempt.findMany({
      where: {
        status: { not: 'IN_PROGRESS' },
        quiz: {
          ...(exam && { exam: { slug: exam } }),
          ...(since && { startAt: { gte: since } }),
        },
        user: { deletedAt: null },
      },
      select: { score: true, user: { select: userSelect } },
    }),
  ]);
  const totals = new Map<string, PlayerPoints>();
  const add = (
    kind: 'challenges' | 'quizzes',
    {
      score,
      user,
    }: { score: number | null; user: (typeof challenges)[number]['user'] },
  ) => {
    const row = totals.get(user.id) ?? {
      id: user.id,
      email: user.email,
      nickname: user.profile?.nickname ?? 'Student',
      publicName: user.profile?.publicName ?? null,
      optedIn: user.profile?.leaderboardOptIn ?? true,
      points: 0,
      challenges: 0,
      quizzes: 0,
      played: 0,
    };
    row.points += score ?? 0;
    row[kind] += 1;
    row.played += 1;
    totals.set(user.id, row);
  };
  for (const row of challenges) add('challenges', row);
  for (const row of quizzes) add('quizzes', row);
  return [...totals.values()];
}

/** Everyone with points, ranked: equal points and games share a place. */
export const rankAll = (players: readonly PlayerPoints[]) =>
  rankPlayers(players, Number.POSITIVE_INFINITY);
