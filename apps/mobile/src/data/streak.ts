import type { SQLiteDatabase } from 'expo-sqlite';
import {
  getStudyDay,
  getStudyStreak,
  previousStudyDay,
  studyDaysBetween,
} from './study-calendar.ts';

/** Practice questions in one study day that count it towards the streak. */
export const streakQuestionTarget = 5;
/** Streak lengths that earn a badge. */
export const streakBadgeDays = [7, 30, 100] as const;
/** Premium may freeze one missed day in any run of this many days. */
export const streakFreezeIntervalDays = 7;

export interface StreakSummary {
  streak: number;
  answeredToday: number;
  doneToday: boolean;
  /** Badge thresholds earned so far, kept even after a streak ends. */
  badges: number[];
  nextBadge: number | null;
  /** A freeze covered yesterday, so the streak survived a missed day. */
  frozeYesterday: boolean;
  /** Premium has a freeze ready for the next missed day. */
  freezeReady: boolean;
}

export async function migrateStreaks(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS streak_freezes (
      owner_id TEXT NOT NULL,
      study_day TEXT NOT NULL,
      PRIMARY KEY (owner_id, study_day)
    );
    CREATE TABLE IF NOT EXISTS streak_badges (
      owner_id TEXT NOT NULL,
      days INTEGER NOT NULL,
      earned_on TEXT NOT NULL,
      PRIMARY KEY (owner_id, days)
    );
  `);
}

/**
 * Days that count: enough practice answers that day, or a finished set
 * (sets finished before answers were counted per day still count).
 */
async function activeDays(db: SQLiteDatabase, ownerId: string) {
  const rows = await db.getAllAsync<{ day: string }>(
    `SELECT study_day AS day FROM practice_daily_usage WHERE owner_id = ?
       GROUP BY study_day HAVING SUM(answered) >= ?
     UNION
     SELECT study_day AS day FROM practice_attempts
       WHERE owner_id = ? AND completed_at IS NOT NULL`,
    ownerId,
    streakQuestionTarget,
    ownerId,
  );
  return rows.map(({ day }) => day);
}

async function frozenDays(db: SQLiteDatabase, ownerId: string) {
  const rows = await db.getAllAsync<{ day: string }>(
    'SELECT study_day AS day FROM streak_freezes WHERE owner_id = ? ORDER BY study_day',
    ownerId,
  );
  return rows.map(({ day }) => day);
}

/** The current streak, without spending a freeze or awarding badges. */
export async function readStreak(
  db: SQLiteDatabase,
  ownerId: string,
  now = new Date(),
) {
  return getStudyStreak(
    await activeDays(db, ownerId),
    getStudyDay(now),
    await frozenDays(db, ownerId),
  );
}

/**
 * Brings the streak up to date: spends a Premium freeze on a single missed
 * yesterday, records any badge just reached and reports today's progress.
 */
export async function getStreakSummary(
  db: SQLiteDatabase,
  ownerId: string,
  { premium, now = new Date() }: { premium: boolean; now?: Date },
): Promise<StreakSummary> {
  const today = getStudyDay(now);
  const yesterday = previousStudyDay(today);
  let summary: StreakSummary | undefined;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const active = new Set(await activeDays(transaction, ownerId));
    const frozen = await frozenDays(transaction, ownerId);
    const lastFreeze = frozen.at(-1);
    let freezeReady =
      premium &&
      (!lastFreeze ||
        studyDaysBetween(lastFreeze, today) >= streakFreezeIntervalDays);
    const before = previousStudyDay(yesterday);
    if (
      freezeReady &&
      !active.has(yesterday) &&
      !frozen.includes(yesterday) &&
      (active.has(before) || frozen.includes(before))
    ) {
      await transaction.runAsync(
        'INSERT INTO streak_freezes (owner_id, study_day) VALUES (?, ?) ON CONFLICT DO NOTHING',
        ownerId,
        yesterday,
      );
      frozen.push(yesterday);
      freezeReady = false;
    }

    const streak = getStudyStreak([...active], today, frozen);
    for (const days of streakBadgeDays) {
      if (streak < days) break;
      await transaction.runAsync(
        'INSERT INTO streak_badges (owner_id, days, earned_on) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
        ownerId,
        days,
        today,
      );
    }
    const badges = (
      await transaction.getAllAsync<{ days: number }>(
        'SELECT days FROM streak_badges WHERE owner_id = ? ORDER BY days',
        ownerId,
      )
    ).map(({ days }) => days);
    const usage = await transaction.getFirstAsync<{ answered: number | null }>(
      'SELECT SUM(answered) AS answered FROM practice_daily_usage WHERE owner_id = ? AND study_day = ?',
      ownerId,
      today,
    );
    const answeredToday = usage?.answered ?? 0;
    summary = {
      streak,
      answeredToday,
      doneToday: active.has(today),
      badges,
      nextBadge: streakBadgeDays.find((days) => days > streak) ?? null,
      frozeYesterday: frozen.includes(yesterday),
      freezeReady,
    };
  });
  if (!summary) throw new Error('Streak unavailable');
  return summary;
}
