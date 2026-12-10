import type { ExamSlug } from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { PracticeQuestion } from './senior-waec-math.ts';
import { bundledPracticeSets } from './study-content.ts';
import { PracticeLimitReached } from './premium.ts';
import { readStreak } from './streak.ts';
import { getStudyDay } from './study-calendar.ts';
import { queueSyncEvent } from './outbox.ts';

interface PracticeSetReference {
  id: string;
  subject: string;
  topic: string;
  description: string;
  questionCount: number;
}

export interface PracticeTopic extends PracticeSetReference {
  hasActiveAttempt: boolean;
  canStart: boolean;
  latestResultId: string | null;
}

export interface PracticeAttempt {
  id: string;
  subject: string;
  topic: string;
  questions: readonly PracticeQuestion[];
  answers: readonly number[];
  completedAt: string | null;
  correctCount: number | null;
}

export const practiceTopicsKey = (ownerId: string, exam: ExamSlug | null) =>
  ['practice-topics', ownerId, exam] as const;

export const practiceProgressKey = (ownerId: string) =>
  ['practice-progress', ownerId] as const;

export async function migratePracticeDatabase(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS practice_sets (
      id TEXT PRIMARY KEY NOT NULL,
      exam_slug TEXT NOT NULL,
      subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      description TEXT NOT NULL,
      question_count INTEGER NOT NULL CHECK (question_count > 0),
      questions_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS practice_sets_exam ON practice_sets (exam_slug, topic);
    CREATE TABLE IF NOT EXISTS practice_attempts (
      id TEXT PRIMARY KEY NOT NULL,
      owner_id TEXT NOT NULL,
      set_id TEXT NOT NULL REFERENCES practice_sets (id),
      started_at TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '[]',
      completed_at TEXT,
      study_day TEXT,
      correct_count INTEGER,
      CHECK ((completed_at IS NULL AND study_day IS NULL AND correct_count IS NULL)
          OR (completed_at IS NOT NULL AND study_day IS NOT NULL AND correct_count IS NOT NULL))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS practice_active_attempt
      ON practice_attempts (owner_id, set_id) WHERE completed_at IS NULL;
    CREATE INDEX IF NOT EXISTS practice_study_day
      ON practice_attempts (owner_id, study_day) WHERE completed_at IS NOT NULL;
    CREATE INDEX IF NOT EXISTS practice_latest_attempt
      ON practice_attempts (owner_id, set_id, completed_at DESC);
  `);
  await seedBundledPracticeSets(db);
}

/** Adds practice sets shipped with the app; existing ones are left alone. */
export async function seedBundledPracticeSets(db: SQLiteDatabase) {
  for (const set of bundledPracticeSets) {
    await db.runAsync(
      `INSERT INTO practice_sets (id, exam_slug, subject, topic, description, question_count, questions_json)
       VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      set.id,
      set.exam,
      set.subject,
      set.topic,
      set.description,
      set.questions.length,
      JSON.stringify(set.questions),
    );
  }
}

/** Questions answered per subject per study day, for the free daily limit. */
export async function migratePracticeUsage(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS practice_daily_usage (
      owner_id TEXT NOT NULL,
      subject TEXT NOT NULL,
      study_day TEXT NOT NULL,
      answered INTEGER NOT NULL DEFAULT 0 CHECK (answered >= 0),
      PRIMARY KEY (owner_id, subject, study_day)
    );
  `);
}

export const practiceUsageKey = (ownerId: string) =>
  ['practice-usage', ownerId] as const;

/** Practice questions answered in a subject on the current study day. */
export async function getPracticeUsedToday(
  db: SQLiteDatabase,
  ownerId: string,
  subject: string,
  now = new Date(),
) {
  const row = await db.getFirstAsync<{ answered: number }>(
    'SELECT answered FROM practice_daily_usage WHERE owner_id = ? AND subject = ? AND study_day = ?',
    ownerId,
    subject,
    getStudyDay(now),
  );
  return row?.answered ?? 0;
}

export async function getPracticeTopics(
  db: SQLiteDatabase,
  ownerId: string,
  exam: ExamSlug | null,
) {
  const rows = await db.getAllAsync<
    Omit<PracticeTopic, 'hasActiveAttempt' | 'canStart'> & {
      hasActiveAttempt: number;
      canStart: number;
    }
  >(
    `WITH topics AS (SELECT s.id, s.subject, s.topic, s.description, s.question_count AS questionCount,
      (s.pack_version IS NULL OR s.pack_version = (SELECT MAX(version) FROM question_packs)) AS canStart,
      EXISTS (
        SELECT 1 FROM practice_attempts a
        WHERE a.set_id = s.id AND a.owner_id = ? AND a.completed_at IS NULL
      ) AS hasActiveAttempt,
      (
        SELECT a.id FROM practice_attempts a
        WHERE a.set_id = s.id AND a.owner_id = ? AND a.completed_at IS NOT NULL
        ORDER BY a.completed_at DESC, a.id DESC LIMIT 1
      ) AS latestResultId
     FROM practice_sets s WHERE s.exam_slug = ?)
     SELECT * FROM topics WHERE canStart OR hasActiveAttempt OR latestResultId IS NOT NULL
     ORDER BY canStart DESC, topic, id`,
    ownerId,
    ownerId,
    exam,
  );
  return rows.map(({ hasActiveAttempt, canStart, ...row }): PracticeTopic => ({
    ...row,
    hasActiveAttempt: Boolean(hasActiveAttempt),
    canStart: Boolean(canStart),
  }));
}

export async function loadPracticeAttempt(
  db: SQLiteDatabase,
  ownerId: string,
  id: string,
): Promise<PracticeAttempt> {
  const row = await db.getFirstAsync<
    Omit<PracticeAttempt, 'questions' | 'answers'> & {
      questionsJson: string;
      answersJson: string;
    }
  >(
    `SELECT a.id, s.subject, s.topic, s.questions_json AS questionsJson,
      a.answers_json AS answersJson, a.completed_at AS completedAt, a.correct_count AS correctCount
     FROM practice_attempts a JOIN practice_sets s ON s.id = a.set_id
     WHERE a.owner_id = ? AND a.id = ?`,
    ownerId,
    id,
  );
  if (!row) throw new Error('Practice attempt unavailable');
  const { questionsJson, answersJson, ...attempt } = row;
  return {
    ...attempt,
    questions: JSON.parse(questionsJson) as PracticeQuestion[],
    answers: JSON.parse(answersJson) as number[],
  };
}

export async function openPracticeAttempt(
  db: SQLiteDatabase,
  ownerId: string,
  setId: string,
  newId: string,
  now = new Date(),
) {
  let attemptId = newId;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    await transaction.runAsync(
      `INSERT INTO practice_attempts (id, owner_id, set_id, started_at)
       SELECT ?, ?, id, ? FROM practice_sets WHERE id = ?
       AND (pack_version IS NULL OR pack_version = (SELECT MAX(version) FROM question_packs))
       ON CONFLICT (owner_id, set_id) WHERE completed_at IS NULL DO NOTHING`,
      newId,
      ownerId,
      now.toISOString(),
      setId,
    );
    const existing = await transaction.getFirstAsync<{ id: string }>(
      `SELECT id FROM practice_attempts WHERE owner_id = ? AND set_id = ? AND completed_at IS NULL`,
      ownerId,
      setId,
    );
    if (!existing) throw new Error('Practice set unavailable');
    attemptId = existing.id;
  });
  return loadPracticeAttempt(db, ownerId, attemptId);
}

export async function recordPracticeAnswer(
  db: SQLiteDatabase,
  ownerId: string,
  attemptId: string,
  questionIndex: number,
  optionIndex: number,
  now = new Date(),
  /** Free daily allowance per subject; null for Premium (unlimited). */
  dailyLimit: number | null = null,
) {
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const attempt = await loadPracticeAttempt(transaction, ownerId, attemptId);
    const question = attempt.questions[questionIndex];
    if (!question || !Object.hasOwn(question.options, optionIndex)) {
      throw new Error('Invalid practice answer');
    }
    const submitted = attempt.answers[questionIndex];
    if (submitted === optionIndex) return;
    if (attempt.completedAt || questionIndex !== attempt.answers.length) {
      throw new Error('This question is no longer open');
    }

    const today = getStudyDay(now);
    if (
      dailyLimit !== null &&
      (await getPracticeUsedToday(
        transaction,
        ownerId,
        attempt.subject,
        now,
      )) >= dailyLimit
    ) {
      throw new PracticeLimitReached(attempt.subject);
    }

    const answers = [...attempt.answers, optionIndex];
    const finished = answers.length === attempt.questions.length;
    const correctCount = finished
      ? answers.filter(
          (choice, index) => choice === attempt.questions[index]?.answerIndex,
        ).length
      : null;
    await transaction.runAsync(
      `UPDATE practice_attempts SET answers_json = ?, completed_at = ?, study_day = ?, correct_count = ?
       WHERE id = ? AND owner_id = ?`,
      JSON.stringify(answers),
      finished ? now.toISOString() : null,
      finished ? today : null,
      correctCount,
      attemptId,
      ownerId,
    );
    if (finished) {
      const set = await transaction.getFirstAsync<{ exam: string }>(
        `SELECT s.exam_slug AS exam FROM practice_attempts a
         JOIN practice_sets s ON s.id = a.set_id WHERE a.id = ? AND a.owner_id = ?`,
        attemptId,
        ownerId,
      );
      if (set)
        await queueSyncEvent(
          transaction,
          ownerId,
          attemptId,
          {
            kind: 'practice-finished',
            payload: {
              exam: set.exam,
              subject: attempt.subject,
              topic: attempt.topic,
              questions: attempt.questions.length,
              correct: correctCount ?? 0,
            },
          },
          now,
        );
    }
    await transaction.runAsync(
      `INSERT INTO practice_daily_usage (owner_id, subject, study_day, answered) VALUES (?, ?, ?, 1)
       ON CONFLICT (owner_id, subject, study_day) DO UPDATE SET answered = answered + 1`,
      ownerId,
      attempt.subject,
      today,
    );
  });
  return loadPracticeAttempt(db, ownerId, attemptId);
}

export async function getPracticeProgress(
  db: SQLiteDatabase,
  ownerId: string,
  exam: ExamSlug | null,
  now = new Date(),
) {
  const today = getStudyDay(now);
  const days = await db.getAllAsync<{
    day: string;
    sets: number;
    answered: number;
    correct: number;
  }>(
    `SELECT a.study_day AS day,
       SUM(CASE WHEN s.exam_slug = ? THEN 1 ELSE 0 END) AS sets,
       SUM(CASE WHEN s.exam_slug = ? THEN s.question_count ELSE 0 END) AS answered,
       SUM(CASE WHEN s.exam_slug = ? THEN a.correct_count ELSE 0 END) AS correct
     FROM practice_attempts a JOIN practice_sets s ON s.id = a.set_id
     WHERE a.owner_id = ? AND a.completed_at IS NOT NULL AND a.study_day <= ?
     GROUP BY a.study_day`,
    exam,
    exam,
    exam,
    ownerId,
    today,
  );
  return {
    setsToday: days.find(({ day }) => day === today)?.sets ?? 0,
    answered: days.reduce((total, day) => total + day.answered, 0),
    correct: days.reduce((total, day) => total + day.correct, 0),
    streak: await readStreak(db, ownerId, now),
  };
}

/**
 * How many questions of a set the student has answered today: the open
 * attempt's answers, or the whole set once an attempt is finished.
 */
export async function getSetAnsweredCount(
  db: SQLiteDatabase,
  ownerId: string,
  setId: string,
) {
  const row = await db.getFirstAsync<{
    answersJson: string;
    completedAt: string | null;
  }>(
    `SELECT answers_json AS answersJson, completed_at AS completedAt
     FROM practice_attempts WHERE owner_id = ? AND set_id = ?
     ORDER BY completed_at IS NULL DESC, completed_at DESC, id DESC LIMIT 1`,
    ownerId,
    setId,
  );
  if (!row) return 0;
  return (JSON.parse(row.answersJson) as number[]).length;
}
