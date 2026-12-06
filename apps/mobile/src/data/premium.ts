import type { PremiumStatus } from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';

/** Practice questions a free student may answer per subject each study day. */
export const freePracticeQuestionsPerDay = 20;

export const premiumStatusKey = (ownerId: string) =>
  ['premium-status', ownerId] as const;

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
