import type { SQLiteDatabase } from 'expo-sqlite';
import { seniorWaecMock } from './senior-waec-mock.ts';
import {
  countCorrectAnswers,
  type TimedAttempt,
  type TimedResult,
} from './timed-assessment.ts';

export const weeklyPreviewDurationMinutes = 20;
const questions = seniorWaecMock.questions.slice(0, 3);
export const weeklyPreviewQuestionCount = questions.length;

interface PreviewRun {
  id: string;
  deadline: number;
  answers: readonly (number | null)[];
  submittedAt: number | null;
}

export type WeeklyPreviewAction =
  | { kind: 'open'; id: string }
  | { kind: 'restart'; id: string }
  | { kind: 'answer'; id: string; question: number; option: number }
  | { kind: 'submit'; id: string };

export const weeklyPreviewKey = (ownerId: string) =>
  ['weekly-challenge-preview', ownerId] as const;

function settingKey(ownerId: string) {
  return `weekly-challenge-preview-v1:${ownerId}`;
}

function present(run: PreviewRun): TimedAttempt {
  const { id, deadline, answers, submittedAt } = run;
  if (submittedAt === null) {
    return {
      id,
      deadline,
      answers,
      questions: questions.map(({ prompt, options }) => ({ prompt, options })),
      status: 'in-progress',
    };
  }
  return {
    id,
    deadline,
    answers,
    submittedAt,
    questions,
    status: submittedAt === deadline ? 'expired' : 'submitted',
    correctCount: countCorrectAnswers(questions, answers),
  };
}

const sampleAnswers = [2, 1, null];
export const sampleWeeklyResult: TimedResult = {
  id: 'sample-weekly-result',
  deadline: weeklyPreviewDurationMinutes * 60_000,
  submittedAt: 360_000,
  answers: sampleAnswers,
  questions,
  correctCount: countCorrectAnswers(questions, sampleAnswers),
  status: 'submitted',
};

async function readRun(
  db: SQLiteDatabase,
  ownerId: string,
): Promise<PreviewRun | null> {
  const saved = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    settingKey(ownerId),
  );
  return saved ? (JSON.parse(saved.value) as PreviewRun) : null;
}

export async function getWeeklyPreview(
  db: SQLiteDatabase,
  ownerId: string,
  now = Date.now(),
) {
  const run = await readRun(db, ownerId);
  if (!run) return null;
  if (run.submittedAt === null && now >= run.deadline) {
    return changeWeeklyPreview(
      db,
      ownerId,
      { kind: 'submit', id: run.id },
      now,
    );
  }
  return present(run);
}

function updateRun(
  current: PreviewRun | null,
  action: WeeklyPreviewAction,
  now: number,
): PreviewRun {
  const active = current?.submittedAt === null && now < current.deadline;
  if (action.kind === 'open' || action.kind === 'restart') {
    if (!current || (action.kind === 'restart' && !active)) {
      return {
        id: action.id,
        deadline: now + weeklyPreviewDurationMinutes * 60_000,
        submittedAt: null,
        answers: questions.map(() => null),
      };
    }
  }
  if (!current) throw new Error('Start a preview attempt first');
  if (current.submittedAt !== null) return current;
  if (now >= current.deadline)
    return { ...current, submittedAt: current.deadline };
  if (action.kind === 'open' || action.kind === 'restart') return current;
  if (current.id !== action.id)
    throw new Error('This preview attempt has changed');
  if (action.kind === 'submit') return { ...current, submittedAt: now };

  const question = questions[action.question];
  if (!question || !Object.hasOwn(question.options, action.option))
    throw new Error('Invalid preview answer');
  const answers = [...current.answers];
  answers[action.question] = action.option;
  return { ...current, answers };
}

export async function changeWeeklyPreview(
  db: SQLiteDatabase,
  ownerId: string,
  action: WeeklyPreviewAction,
  now?: number,
): Promise<TimedAttempt> {
  let next!: PreviewRun;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const current = await readRun(tx, ownerId);
    next = updateRun(current, action, now ?? Date.now());
    if (next !== current) {
      await tx.runAsync(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        settingKey(ownerId),
        JSON.stringify(next),
      );
    }
  });
  return present(next);
}
