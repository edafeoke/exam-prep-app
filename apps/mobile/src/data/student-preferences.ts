import type { SQLiteDatabase } from 'expo-sqlite';

export interface StudentPreferences {
  studyReminders: boolean;
  homeMotion: boolean;
}

export interface StudyNotification {
  studyDay: string;
  isRead: boolean;
}

export type StudentPreference = keyof StudentPreferences;

const preferenceKey = (ownerId: string, preference: StudentPreference) =>
  `student-preference-v1:${preference}:${ownerId}`;

export const studentPreferencesKey = (ownerId: string) =>
  ['student-preferences', ownerId] as const;
export const studentInboxKey = (ownerId: string) =>
  ['student-inbox', ownerId] as const;

export async function migrateStudentInbox(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE student_inbox (
      owner_id TEXT NOT NULL,
      study_day TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
      PRIMARY KEY (owner_id, study_day)
    );
  `);
}

export async function getStudentPreferences(
  db: SQLiteDatabase,
  ownerId: string,
): Promise<StudentPreferences> {
  const reminders = preferenceKey(ownerId, 'studyReminders');
  const motion = preferenceKey(ownerId, 'homeMotion');
  const off = await db.getAllAsync<{ key: string }>(
    "SELECT key FROM settings WHERE key IN (?, ?) AND value = 'off'",
    reminders,
    motion,
  );
  return {
    studyReminders: !off.some(({ key }) => key === reminders),
    homeMotion: !off.some(({ key }) => key === motion),
  };
}

export async function setStudentPreference(
  db: SQLiteDatabase,
  ownerId: string,
  preference: StudentPreference,
  enabled: boolean,
) {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    preferenceKey(ownerId, preference),
    enabled ? 'on' : 'off',
  );
  return getStudentPreferences(db, ownerId);
}

export async function loadStudentInbox(
  db: SQLiteDatabase,
  ownerId: string,
  studyDay?: string,
): Promise<StudyNotification[]> {
  if (studyDay) {
    await db.runAsync(
      `INSERT INTO student_inbox (owner_id, study_day)
       SELECT p.owner_id, p.study_day FROM daily_study_plans p
       WHERE p.owner_id = ? AND p.study_day = ?
         AND COALESCE((SELECT value FROM settings WHERE key = ?), 'on') = 'on'
         AND NOT EXISTS (SELECT 1 FROM practice_attempts a WHERE a.owner_id = p.owner_id
           AND a.set_id = p.set_id AND a.study_day = p.study_day)
       ON CONFLICT (owner_id, study_day) DO NOTHING`,
      ownerId,
      studyDay,
      preferenceKey(ownerId, 'studyReminders'),
    );
  }
  const rows = await db.getAllAsync<{ studyDay: string; isRead: number }>(
    'SELECT study_day AS studyDay, is_read AS isRead FROM student_inbox WHERE owner_id = ? ORDER BY study_day DESC',
    ownerId,
  );
  return rows.map(({ studyDay, isRead }) => ({
    studyDay,
    isRead: isRead === 1,
  }));
}

export function markNotificationRead(
  db: SQLiteDatabase,
  ownerId: string,
  studyDay: string,
) {
  return db.runAsync(
    'UPDATE student_inbox SET is_read = 1 WHERE owner_id = ? AND study_day = ?',
    ownerId,
    studyDay,
  );
}
