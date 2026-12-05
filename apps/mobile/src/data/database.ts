import type {
  ExamCategory,
  ExamSlug,
  SyncAcknowledgement,
} from '@exam-prep/shared-types';
import { examSlugSchema, syncBatchSchema } from '@exam-prep/validation';
import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { apiRequest } from './api';
import { readCachedExamCatalog, saveExamCatalog } from './exam-catalog';

export { migrateLocalDatabase } from './local-schema';

export async function getSelectedExam(
  database: SQLiteDatabase,
  userId: string,
) {
  const row = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    `selected-exam:${userId}`,
  );
  const value = examSlugSchema.safeParse(row?.value);
  return value.success ? value.data : null;
}

export async function saveSelectedExam(
  database: SQLiteDatabase,
  exam: ExamSlug,
  userId?: string,
) {
  await database.withExclusiveTransactionAsync(async (transaction) => {
    await transaction.runAsync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      `selected-exam:${userId ?? 'guest'}`,
      exam,
    );
    if (userId) {
      const event = {
        id: randomUUID(),
        kind: 'exam-selected',
        payload: { exam },
        occurredAt: new Date().toISOString(),
      };
      await transaction.runAsync(
        'INSERT INTO outbox (id, user_id, event, created_at) VALUES (?, ?, ?, ?)',
        event.id,
        userId,
        JSON.stringify(event),
        event.occurredAt,
      );
    }
  });
}

export async function loadExamCatalog(
  database: SQLiteDatabase,
): Promise<ExamCategory[]> {
  let exams: ExamCategory[];
  try {
    exams = await apiRequest<ExamCategory[]>('exams');
  } catch (error) {
    const cached = await readCachedExamCatalog(database);
    if (cached.length === 0) throw error;
    return cached;
  }

  await saveExamCatalog(database, exams);
  return readCachedExamCatalog(database);
}

export async function flushOutbox(
  database: SQLiteDatabase,
  userId: string,
  token: string,
) {
  const rows = await database.getAllAsync<{ id: string; event: string }>(
    'SELECT id, event FROM outbox WHERE user_id = ? ORDER BY created_at, id LIMIT 50',
    userId,
  );
  if (rows.length === 0) return 0;

  const batch = syncBatchSchema.parse({
    events: rows.map(({ event }) => JSON.parse(event)),
  });
  const { accepted } = await apiRequest<SyncAcknowledgement>('sync/events', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(batch),
  });
  const sent = new Set(rows.map(({ id }) => id));
  await database.withExclusiveTransactionAsync(async (transaction) => {
    for (const id of accepted) {
      if (sent.has(id))
        await transaction.runAsync(
          'DELETE FROM outbox WHERE id = ? AND user_id = ?',
          id,
          userId,
        );
    }
  });
  return rows.length;
}
