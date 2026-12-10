import type { SQLiteDatabase } from 'expo-sqlite';

/** Events the app sends to the server when it next can (see flushOutbox). */
export type SyncEventInput =
  | { kind: 'exam-selected'; payload: { exam: string } }
  | {
      kind: 'practice-finished';
      payload: {
        exam: string;
        subject: string;
        topic: string;
        questions: number;
        correct: number;
      };
    }
  | {
      kind: 'mock-finished';
      payload: {
        exam: string;
        mockId: string;
        questions: number;
        correct: number;
        expired: boolean;
      };
    };

/**
 * Queues an event for a signed-in student; guests' results stay on the
 * phone. Reusing an id (an attempt's own id) makes queueing it twice
 * harmless, here and on the server.
 */
export async function queueSyncEvent(
  db: SQLiteDatabase,
  ownerId: string,
  id: string,
  event: SyncEventInput,
  occurredAt: Date,
) {
  if (ownerId === 'guest') return;
  const row = { id, ...event, occurredAt: occurredAt.toISOString() };
  await db.runAsync(
    'INSERT OR IGNORE INTO outbox (id, user_id, event, created_at) VALUES (?, ?, ?, ?)',
    id,
    ownerId,
    JSON.stringify(row),
    row.occurredAt,
  );
}
