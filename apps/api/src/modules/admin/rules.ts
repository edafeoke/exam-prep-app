import { createHash } from 'node:crypto';
import {
  examNames,
  type AnnouncementAudience,
  type ExamSlug,
} from '@exam-prep/shared-types';

const dayMs = 24 * 60 * 60 * 1000;

/** UTC calendar day, YYYY-MM-DD. */
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** One row per day for the last `days` days, ending today, zero-filled. */
export function dailySeries(dates: readonly Date[], days: number, now: Date) {
  const counts = new Map<string, number>();
  for (const date of dates) {
    const key = isoDay(date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return Array.from({ length: days }, (_, index) => {
    const day = isoDay(new Date(today - (days - 1 - index) * dayMs));
    return { day, count: counts.get(day) ?? 0 };
  });
}

/** First moment of the series that ends today and covers `days` days. */
export function seriesStart(days: number, now: Date) {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return new Date(today - (days - 1) * dayMs);
}

/** Successful payments summed by month and currency, newest month first. */
export function monthlyRevenue(
  payments: readonly { paidAt: Date; amountMinor: number; currency: string }[],
) {
  const totals = new Map<
    string,
    { month: string; currency: string; amountMinor: number; payments: number }
  >();
  for (const { paidAt, amountMinor, currency } of payments) {
    const month = paidAt.toISOString().slice(0, 7);
    const key = `${month} ${currency}`;
    const row = totals.get(key) ?? {
      month,
      currency,
      amountMinor: 0,
      payments: 0,
    };
    row.amountMinor += amountMinor;
    row.payments += 1;
    totals.set(key, row);
  }
  return [...totals.values()].sort(
    (a, b) =>
      b.month.localeCompare(a.month) || a.currency.localeCompare(b.currency),
  );
}

/**
 * Ranks players by challenge points (correct answers in finished
 * challenges), then by fewer challenges played. Equal players share a rank.
 */
export function rankPlayers<T extends { points: number; challenges: number }>(
  players: readonly T[],
  limit = 50,
) {
  const sorted = [...players].sort(
    (a, b) => b.points - a.points || a.challenges - b.challenges,
  );
  let rank = 0;
  return sorted.slice(0, limit).map((player, index) => {
    const previous = sorted[index - 1];
    if (
      !previous ||
      previous.points !== player.points ||
      previous.challenges !== player.challenges
    )
      rank = index + 1;
    return { ...player, rank };
  });
}

/** Monday 00:00 UTC of the week containing `now`. */
export function weekStart(now: Date) {
  const midnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const weekday = (new Date(midnight).getUTCDay() + 6) % 7;
  return new Date(midnight - weekday * dayMs);
}

export function quizState(startAt: Date, endAt: Date, now: Date) {
  if (now < startAt) return 'upcoming' as const;
  if (now < endAt) return 'live' as const;
  return 'ended' as const;
}

/** Two time ranges share at least a moment. */
export const overlaps = (
  a: { startAt: Date; endAt: Date },
  b: { startAt: Date; endAt: Date },
) => a.startAt < b.endAt && b.startAt < a.endAt;

/** URL-friendly slug for a subject name. */
export function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_-]+/g, '-')
      .slice(0, 60)
      .replace(/^-|-$/g, '') || 'subject'
  );
}

/** Question-bank topics are keyed by a hash of their lowercased name. */
export const bankTopicSlug = (name: string) =>
  createHash('sha256').update(name.toLowerCase()).digest('hex');
export const isBankTopicSlug = (slug: string) => /^[0-9a-f]{64}$/.test(slug);

export function describeAudience(
  audience: AnnouncementAudience,
  studentName?: string,
) {
  if (audience.kind === 'all') return 'All students';
  if (audience.kind === 'exam')
    return `${examNames[audience.exam as ExamSlug]} students`;
  return studentName ? `One student: ${studentName}` : 'One student';
}
