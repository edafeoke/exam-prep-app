import type { PremiumStatus } from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';

/** Practice questions a free student may answer per subject each study day. */
export const freePracticeQuestionsPerDay = 20;

export const premiumStatusKey = (ownerId: string) =>
  ['premium-status', ownerId] as const;

/** Premium is free for this many days: from sign-up, or first use as a guest. */
export const freeTrialDays = 14;
const day = 24 * 60 * 60 * 1000;
const guestTrialKey = 'guest-trial-started-v1';

export const guestTrialKeyFor = ['guest-trial'] as const;

/**
 * A guest's trial, started the first time it is asked for on this phone.
 * Accounts get theirs from the server, counted from sign-up.
 */
export async function guestTrialStatus(
  db: SQLiteDatabase,
  now = new Date(),
): Promise<PremiumStatus> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING',
    guestTrialKey,
    now.toISOString(),
  );
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    guestTrialKey,
  );
  const started = Date.parse(row?.value ?? '');
  const ends = new Date(
    (Number.isFinite(started) ? started : now.getTime()) + freeTrialDays * day,
  );
  const active = ends.getTime() > now.getTime();
  return {
    premium: active,
    plan: active ? 'Free trial' : null,
    expiresAt: active ? ends.toISOString() : null,
    studentCode: '',
    source: active ? 'trial' : null,
  };
}

const cacheKey = (ownerId: string) => `premium-status-v1:${ownerId}`;

/**
 * Premium counts only while its end time is still ahead, so a status cached
 * before going offline lapses on time instead of lasting until the next sync.
 */
export function hasPremium(
  status: PremiumStatus | null | undefined,
  now = new Date(),
) {
  if (!status?.premium || !status.expiresAt) return false;
  return Date.parse(status.expiresAt) > now.getTime();
}

export async function readCachedPremium(
  db: SQLiteDatabase,
  ownerId: string,
): Promise<PremiumStatus | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    cacheKey(ownerId),
  );
  if (!row) return null;
  try {
    const saved = JSON.parse(row.value) as PremiumStatus;
    return typeof saved.studentCode === 'string' ? saved : null;
  } catch {
    return null;
  }
}

export async function writeCachedPremium(
  db: SQLiteDatabase,
  ownerId: string,
  status: PremiumStatus,
) {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    cacheKey(ownerId),
    JSON.stringify(status),
  );
}

export class PracticeLimitReached extends Error {
  readonly subject: string;

  constructor(subject: string) {
    super(`Today's free ${subject} questions are used up`);
    this.name = 'PracticeLimitReached';
    this.subject = subject;
  }
}
