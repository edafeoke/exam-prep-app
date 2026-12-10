import type { ExamSlug } from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  currentMathsMock,
  getInstalledQuestionPack,
} from './question-pack-store.ts';
import { seniorWaecMock, type MockSolution } from './senior-waec-mock.ts';
import { hasStudyContent } from './study-content.ts';
import { queueSyncEvent } from './outbox.ts';
import {
  countCorrectAnswers,
  type TimedAttempt,
  type TimedResult,
} from './timed-assessment.ts';

interface MockScore {
  id: string;
  questionCount: number;
  correctCount: number;
}

interface AttemptRow {
  id: string;
  exam_slug: string;
  mock_id: string;
  deadline: number;
  answers_json: string;
  questions_json: string;
  submitted_at: number | null;
  correct_count: number | null;
}

export const mockOverviewKey = (ownerId: string, exam: ExamSlug | null) =>
  ['mock-overview', ownerId, exam] as const;

export async function migrateMockDatabase(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE mock_attempts (
      id TEXT PRIMARY KEY NOT NULL,
      owner_id TEXT NOT NULL,
      exam_slug TEXT NOT NULL,
      mock_id TEXT NOT NULL,
      deadline INTEGER NOT NULL,
      question_count INTEGER NOT NULL CHECK (question_count > 0),
      questions_json TEXT NOT NULL,
      answers_json TEXT NOT NULL,
      submitted_at INTEGER,
      correct_count INTEGER,
      CHECK (submitted_at IS NULL OR submitted_at <= deadline),
      CHECK (correct_count IS NULL OR correct_count BETWEEN 0 AND question_count),
      CHECK ((submitted_at IS NULL) = (correct_count IS NULL))
    );
    CREATE UNIQUE INDEX mock_one_open_attempt
      ON mock_attempts (owner_id, exam_slug) WHERE submitted_at IS NULL;
    CREATE INDEX mock_latest_score
      ON mock_attempts (owner_id, exam_slug, submitted_at DESC) WHERE submitted_at IS NOT NULL;
  `);
}

function toAttempt(row: AttemptRow): TimedAttempt {
  const questions = JSON.parse(row.questions_json) as MockSolution[];
  const base = {
    id: row.id,
    deadline: row.deadline,
    answers: JSON.parse(row.answers_json) as (number | null)[],
  };
  if (row.submitted_at !== null && row.correct_count !== null) {
    return {
      ...base,
      status: row.submitted_at === row.deadline ? 'expired' : 'submitted',
      questions,
      submittedAt: row.submitted_at,
      correctCount: row.correct_count,
    };
  }
  return {
    ...base,
    status: 'in-progress',
    questions: questions.map(({ prompt, options }) => ({ prompt, options })),
  };
}

function findActiveAttempt(
  db: SQLiteDatabase,
  ownerId: string,
  exam: ExamSlug,
) {
  return db.getFirstAsync<AttemptRow>(
    'SELECT * FROM mock_attempts WHERE owner_id = ? AND exam_slug = ? AND submitted_at IS NULL',
    ownerId,
    exam,
  );
}

async function readAttempt(db: SQLiteDatabase, ownerId: string, id: string) {
  const row = await db.getFirstAsync<AttemptRow>(
    'SELECT * FROM mock_attempts WHERE owner_id = ? AND id = ?',
    ownerId,
    id,
  );
  if (!row) throw new Error('Mock attempt unavailable');
  return row;
}

async function completeAttempt(
  db: SQLiteDatabase,
  ownerId: string,
  row: AttemptRow,
  now: number,
) {
  if (row.submitted_at !== null) return row;
  const submittedAt = Math.min(now, row.deadline);
  const questions = JSON.parse(row.questions_json) as MockSolution[];
  const answers = JSON.parse(row.answers_json) as (number | null)[];
  const correctCount = countCorrectAnswers(questions, answers);
  await db.runAsync(
    'UPDATE mock_attempts SET submitted_at = ?, correct_count = ? WHERE owner_id = ? AND id = ?',
    submittedAt,
    correctCount,
    ownerId,
    row.id,
  );
  await queueSyncEvent(
    db,
    ownerId,
    row.id,
    {
      kind: 'mock-finished',
      payload: {
        exam: row.exam_slug,
        mockId: row.mock_id,
        questions: questions.length,
        correct: correctCount,
        expired: submittedAt === row.deadline,
      },
    },
    new Date(submittedAt),
  );
  return { ...row, submitted_at: submittedAt, correct_count: correctCount };
}

export async function settleExpiredMock(
  db: SQLiteDatabase,
  ownerId: string,
  exam: ExamSlug,
  now = Date.now(),
) {
  const active = await findActiveAttempt(db, ownerId, exam);
  if (active && active.deadline <= now) {
    await submitMockAttempt(db, ownerId, active.id, now);
    return false;
  }
  return active !== null;
}

interface RecentMockScore extends MockScore {
  submittedAt: number;
  expired: boolean;
}

export async function getRecentMockScores(
  db: SQLiteDatabase,
  ownerId: string,
  exam: ExamSlug,
  limit: number,
): Promise<RecentMockScore[]> {
  const scores = await db.getAllAsync<
    Omit<RecentMockScore, 'expired'> & { expired: number }
  >(
    `SELECT id, correct_count AS correctCount, question_count AS questionCount,
       submitted_at AS submittedAt, (submitted_at = deadline) AS expired
     FROM mock_attempts WHERE owner_id = ? AND exam_slug = ? AND submitted_at IS NOT NULL
     ORDER BY submitted_at DESC, rowid DESC LIMIT ?`,
    ownerId,
    exam,
    limit,
  );
  return scores.map((score) => ({ ...score, expired: Boolean(score.expired) }));
}

export async function getMockOverview(
  db: SQLiteDatabase,
  ownerId: string,
  exam: ExamSlug | null,
  now = Date.now(),
) {
  if (!hasStudyContent(exam)) {
    return { hasActiveAttempt: false, latestScore: null };
  }
  const hasActiveAttempt = await settleExpiredMock(db, ownerId, exam, now);
  const [latest] = await getRecentMockScores(db, ownerId, exam, 1);
  const latestScore = latest
    ? {
        id: latest.id,
        questionCount: latest.questionCount,
        correctCount: latest.correctCount,
      }
    : null;
  return { hasActiveAttempt, latestScore };
}

export async function beginMockAttempt(
  db: SQLiteDatabase,
  ownerId: string,
  id: string,
  now?: number,
  exam: ExamSlug = seniorWaecMock.exam,
): Promise<TimedAttempt> {
  let row: AttemptRow | undefined;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const active = await findActiveAttempt(transaction, ownerId, exam);
    const time = now ?? Date.now();
    if (active) {
      row =
        active.deadline <= time
          ? await completeAttempt(transaction, ownerId, active, time)
          : active;
      return;
    }

    const mock = currentMathsMock(
      await getInstalledQuestionPack(transaction),
      exam,
    );
    const deadline = time + mock.durationMinutes * 60_000;
    const answers = mock.questions.map(() => null);
    await transaction.runAsync(
      `INSERT INTO mock_attempts (id, owner_id, exam_slug, mock_id, deadline, question_count, questions_json, answers_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      ownerId,
      mock.exam,
      mock.id,
      deadline,
      mock.questions.length,
      JSON.stringify(mock.questions),
      JSON.stringify(answers),
    );
    row = await readAttempt(transaction, ownerId, id);
  });
  if (!row) throw new Error('Mock attempt unavailable');
  return toAttempt(row);
}

export async function saveMockAnswer(
  db: SQLiteDatabase,
  ownerId: string,
  id: string,
  questionIndex: number,
  optionIndex: number,
  now?: number,
): Promise<TimedAttempt> {
  let row: AttemptRow | undefined;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const current = await readAttempt(transaction, ownerId, id);
    const time = now ?? Date.now();
    if (current.submitted_at !== null || current.deadline <= time) {
      row = await completeAttempt(transaction, ownerId, current, time);
      return;
    }

    const { questions, answers } = toAttempt(current);
    const question = questions[questionIndex];
    if (!question || !Object.hasOwn(question.options, optionIndex)) {
      throw new Error('Invalid mock answer');
    }
    const updated = [...answers];
    updated[questionIndex] = optionIndex;
    const answersJson = JSON.stringify(updated);
    await transaction.runAsync(
      'UPDATE mock_attempts SET answers_json = ? WHERE owner_id = ? AND id = ?',
      answersJson,
      ownerId,
      id,
    );
    row = { ...current, answers_json: answersJson };
  });
  if (!row) throw new Error('Mock attempt unavailable');
  return toAttempt(row);
}

export async function submitMockAttempt(
  db: SQLiteDatabase,
  ownerId: string,
  id: string,
  now?: number,
): Promise<TimedResult> {
  let row: AttemptRow | undefined;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const current = await readAttempt(transaction, ownerId, id);
    row = await completeAttempt(
      transaction,
      ownerId,
      current,
      now ?? Date.now(),
    );
  });
  if (!row) throw new Error('Mock attempt unavailable');
  return requireResult(row);
}

export async function loadMockResult(
  db: SQLiteDatabase,
  ownerId: string,
  id: string,
) {
  return requireResult(await readAttempt(db, ownerId, id));
}

function requireResult(row: AttemptRow) {
  const result = toAttempt(row);
  if (result.status === 'in-progress')
    throw new Error('Mock is still in progress');
  return result;
}
