import type { SQLiteDatabase } from 'expo-sqlite';
import { migrateMistakeReviews } from './maths-progress.ts';
import { migrateMockDatabase } from './mock-store.ts';
import { migratePracticeDatabase } from './practice-store.ts';
import { migrateQuestionPackDatabase } from './question-pack-store.ts';
import { migrateDailyStudyPlans } from './study-plan.ts';
import { migrateStudentInbox } from './student-preferences.ts';

export async function migrateLocalDatabase(database: SQLiteDatabase) {
  await database.execAsync(
    'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;',
  );
  await database.withExclusiveTransactionAsync(async (transaction) => {
    const version = await transaction.getFirstAsync<{ user_version: number }>(
      'PRAGMA user_version',
    );
    const previous = version?.user_version ?? 0;
    if (previous >= 7) return;
    if (previous < 1) {
      await transaction.execAsync(`
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS exam_catalog (slug TEXT PRIMARY KEY, name TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS outbox (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          event TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS outbox_user_idx ON outbox (user_id, created_at);
      `);
    }
    if (previous < 2) await migratePracticeDatabase(transaction);
    if (previous < 3) await migrateMockDatabase(transaction);
    if (previous < 4) await migrateQuestionPackDatabase(transaction);
    if (previous < 5) await migrateMistakeReviews(transaction);
    if (previous < 6) await migrateDailyStudyPlans(transaction);
    await transaction.execAsync(
      'ALTER TABLE exam_catalog ADD COLUMN confirmed_start_date TEXT;',
    );
    await migrateStudentInbox(transaction);
    await transaction.execAsync('PRAGMA user_version = 7;');
  });
}
