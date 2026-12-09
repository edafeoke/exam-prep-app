import type { ExamSlug } from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  getRecentMockScores,
  loadMockResult,
  settleExpiredMock,
} from './mock-store.ts';
import { loadPracticeAttempt } from './practice-store.ts';
import { seniorWaecMock, type MockSolution } from './senior-waec-mock.ts';
import { studyContentFor } from './study-content.ts';

interface TopicAccuracy {
  topic: string;
  correct: number;
  answered: number;
}

type MistakeSource = 'practice' | 'mock';
interface MistakeRef {
  source: MistakeSource;
  attemptId: string;
  questionIndex: number;
}

export interface ReviewMistake extends MistakeRef {
  prompt: string;
  options: readonly string[];
  topic: string | null;
}

interface FinishedAttempt {
  id: string;
  topic: string | null;
  questions: string;
  answers: string;
  completedAt: number;
}

/** Subject studied for an exam; Senior WAEC when none is given. */
function scope(exam: ExamSlug = seniorWaecMock.exam) {
  return { exam, subject: studyContentFor(exam)?.subject ?? '' };
}

export const mathsProgressKey = (ownerId: string) =>
  ['maths-progress', ownerId] as const;

export async function migrateMistakeReviews(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE mistake_corrections (
      owner_id TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('practice', 'mock')),
      attempt_id TEXT NOT NULL,
      question_index INTEGER NOT NULL CHECK (question_index >= 0),
      PRIMARY KEY (owner_id, source, attempt_id, question_index)
    );
  `);
}

export function getMathsTopicAccuracy(
  db: SQLiteDatabase,
  ownerId: string,
  throughDay: string | null = null,
  examSlug?: ExamSlug,
) {
  const { exam, subject } = scope(examSlug);
  return db.getAllAsync<TopicAccuracy>(
    `SELECT MIN(s.topic) AS topic,
        SUM(a.correct_count) AS correct, SUM(s.question_count) AS answered
       FROM practice_attempts a JOIN practice_sets s ON s.id = a.set_id
       WHERE a.owner_id = ? AND s.exam_slug = ? AND s.subject = ? AND a.completed_at IS NOT NULL
         AND (? IS NULL OR a.study_day <= ?)
       GROUP BY s.topic COLLATE NOCASE ORDER BY topic COLLATE NOCASE`,
    ownerId,
    exam,
    subject,
    throughDay,
    throughDay,
  );
}

export async function getMathsProgress(
  db: SQLiteDatabase,
  ownerId: string,
  now = Date.now(),
  examSlug?: ExamSlug,
) {
  const { exam } = scope(examSlug);
  await settleExpiredMock(db, ownerId, exam, now);
  const [topics, recentMocks, mistakes] = await Promise.all([
    getMathsTopicAccuracy(db, ownerId, null, exam),
    getRecentMockScores(db, ownerId, exam, 5),
    getMistakes(db, ownerId, exam),
  ]);
  return { topics, recentMocks, mistakes };
}

async function getMistakes(
  db: SQLiteDatabase,
  ownerId: string,
  examSlug: ExamSlug,
) {
  const { exam, subject } = scope(examSlug);
  // Questions are immutable within each set/version. Its newest attempt supplies its latest answers.
  const [practice, mocks, corrected] = await Promise.all([
    db.getAllAsync<FinishedAttempt>(
      `WITH latest AS (
         SELECT a.id, a.set_id, a.answers_json, a.completed_at,
           ROW_NUMBER() OVER (PARTITION BY a.set_id ORDER BY a.completed_at DESC, a.rowid DESC) AS rank
         FROM practice_attempts a JOIN practice_sets s ON s.id = a.set_id
         WHERE a.owner_id = ? AND a.completed_at IS NOT NULL AND s.exam_slug = ? AND s.subject = ?
       )
       SELECT a.id, s.topic, s.questions_json AS questions, a.answers_json AS answers,
         CAST(ROUND(unixepoch(a.completed_at, 'subsec') * 1000) AS INTEGER) AS completedAt
       FROM latest a JOIN practice_sets s ON s.id = a.set_id WHERE a.rank = 1`,
      ownerId,
      exam,
      subject,
    ),
    db.getAllAsync<FinishedAttempt>(
      `WITH latest AS (
         SELECT id, questions_json, answers_json, submitted_at,
           ROW_NUMBER() OVER (PARTITION BY mock_id ORDER BY submitted_at DESC, rowid DESC) AS rank
         FROM mock_attempts WHERE owner_id = ? AND exam_slug = ? AND submitted_at IS NOT NULL
       )
       SELECT id, NULL AS topic, questions_json AS questions, answers_json AS answers,
         submitted_at AS completedAt FROM latest WHERE rank = 1`,
      ownerId,
      exam,
    ),
    db.getAllAsync<MistakeRef>(
      `SELECT source, attempt_id AS attemptId, question_index AS questionIndex
       FROM mistake_corrections WHERE owner_id = ?`,
      ownerId,
    ),
  ]);

  const history = [
    ...practice.map((row) => ({ ...row, source: 'practice' as const })),
    ...mocks.map((row) => ({ ...row, source: 'mock' as const })),
  ].sort((a, b) => b.completedAt - a.completedAt || b.id.localeCompare(a.id));
  const retries = new Set(corrected.map(referenceKey));
  const seen = new Set<string>();
  const mistakes: ReviewMistake[] = [];

  for (const attempt of history) {
    const questions = JSON.parse(attempt.questions) as MockSolution[];
    const answers = JSON.parse(attempt.answers) as (number | null)[];
    for (const [questionIndex, question] of questions.entries()) {
      const { prompt, options, answerIndex } = question;
      const identity = JSON.stringify([prompt, options, answerIndex]);
      if (seen.has(identity)) continue;
      seen.add(identity);
      if (answers[questionIndex] === answerIndex) continue;
      const ref = {
        source: attempt.source,
        attemptId: attempt.id,
        questionIndex,
      };
      if (!retries.has(referenceKey(ref))) {
        mistakes.push({ ...ref, topic: attempt.topic, prompt, options });
      }
    }
  }
  return mistakes;
}

function referenceKey({ source, attemptId, questionIndex }: MistakeRef) {
  return JSON.stringify([source, attemptId, questionIndex]);
}

export async function checkMistakeAnswer(
  db: SQLiteDatabase,
  ownerId: string,
  ref: MistakeRef,
  selected: number,
) {
  const attempt =
    ref.source === 'practice'
      ? await loadPracticeAttempt(db, ownerId, ref.attemptId)
      : await loadMockResult(db, ownerId, ref.attemptId);
  const question = attempt.questions[ref.questionIndex];
  if (
    ('completedAt' in attempt && !attempt.completedAt) ||
    !question ||
    attempt.answers[ref.questionIndex] === question.answerIndex ||
    !Object.hasOwn(question.options, selected)
  ) {
    throw new Error('Mistake answer unavailable');
  }
  const correct = selected === question.answerIndex;
  if (correct) {
    await db.runAsync(
      `INSERT INTO mistake_corrections (owner_id, source, attempt_id, question_index)
       VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING`,
      ownerId,
      ref.source,
      ref.attemptId,
      ref.questionIndex,
    );
  }
  return { correct, selected, question };
}
