import type {
  LeaderboardEntry,
  LeaderboardMe,
  LeaderboardPeriod,
} from '@exam-prep/shared-types';
import { ordinalOf } from './weekly-quiz.ts';

export const periodLabels: Record<LeaderboardPeriod, string> = {
  week: 'This week',
  all: 'All time',
};

export const pointsLabel = (points: number) =>
  `${points} ${points === 1 ? 'pt' : 'pts'}`;

/** "4th of 12 students · 7 pts", or a nudge when you have no points yet. */
export function placeText(me: LeaderboardMe, period: LeaderboardPeriod) {
  if (me.rank === null)
    return period === 'week' ? 'No points yet this week' : 'No points yet';
  const players = `${me.players} ${me.players === 1 ? 'student' : 'students'}`;
  return `${ordinalOf(me.rank)} of ${players} · ${pointsLabel(me.points)}`;
}

/** Whether a row of the public list is you. */
export const isMine = (entry: LeaderboardEntry, me: LeaderboardMe | null) =>
  Boolean(me?.optedIn && me.rank === entry.rank && me.shownName === entry.name);
