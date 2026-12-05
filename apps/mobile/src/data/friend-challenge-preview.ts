import type { SQLiteDatabase } from 'expo-sqlite';
import { seniorWaecMock, type MockQuestion } from './senior-waec-mock.ts';
import { countCorrectAnswers } from './timed-assessment.ts';

const friends = {
  ada: { id: 'ada', name: 'Ada O.', correctCount: 2 },
  tunde: { id: 'tunde', name: 'Tunde A.', correctCount: 1 },
} as const;

type FriendId = keyof typeof friends;
export const sampleChallengeFriends = Object.values(friends).map(
  ({ id, name }) => ({ id, name }),
);

const questions = seniorWaecMock.questions.slice(3, 6);
export const friendPreviewQuestionCount = questions.length;

interface PreviewRun {
  id: string;
  friendId: FriendId;
  status: 'pending' | 'ready' | 'playing' | 'completed';
  answers: readonly number[];
}

export type FriendPreviewAction =
  | { kind: 'invite'; id: string; friendId: FriendId }
  | { kind: 'accept'; id: string }
  | { kind: 'start'; id: string }
  | { kind: 'answer'; id: string; index: number; option: number };

const settingKey = (ownerId: string) =>
  `friend-challenge-preview-v1:${ownerId}`;
export const friendPreviewKey = (ownerId: string) =>
  ['friend-challenge-preview', ownerId] as const;

function present(run: PreviewRun) {
  const { name, correctCount: friendCorrectCount } = friends[run.friendId];
  const friend = { id: run.friendId, name };
  const base = { id: run.id, friend };
  const { status, answers } = run;

  if (status === 'playing') {
    const index = answers.length;
    const { prompt, options } = questions[index]!;
    const question: MockQuestion = { prompt, options };
    return { ...base, status, index, question };
  }

  if (status === 'completed') {
    const correctCount = countCorrectAnswers(questions, answers);
    const outcome =
      correctCount === friendCorrectCount
        ? 'draw'
        : correctCount > friendCorrectCount
          ? 'win'
          : 'loss';
    return {
      ...base,
      status,
      answers,
      questions,
      correctCount,
      friendCorrectCount,
      outcome,
    } as const;
  }

  return { ...base, status };
}

export type FriendPreview = ReturnType<typeof present>;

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

export async function getFriendPreview(db: SQLiteDatabase, ownerId: string) {
  const saved = await readRun(db, ownerId);
  return saved ? present(saved) : null;
}

function updateRun(
  current: PreviewRun | null,
  action: FriendPreviewAction,
): PreviewRun {
  if (action.kind === 'invite') {
    if (current?.id === action.id) return current;
    if (current && current.status !== 'completed')
      throw new Error('Finish the current sample invite first');
    return {
      id: action.id,
      friendId: action.friendId,
      status: 'pending',
      answers: [],
    };
  }

  if (current?.id !== action.id)
    throw new Error('The sample invite has changed');
  if (action.kind === 'accept') {
    return current.status === 'pending'
      ? { ...current, status: 'ready' }
      : current;
  }
  if (action.kind === 'start') {
    if (current.status === 'pending')
      throw new Error('Accept the sample invite first');
    return current.status === 'ready'
      ? { ...current, status: 'playing' }
      : current;
  }

  if (current.status === 'completed') return current;
  if (current.status !== 'playing')
    throw new Error('Start the friend challenge first');
  if (action.index < current.answers.length) return current;
  const question = questions[current.answers.length];
  if (
    action.index !== current.answers.length ||
    !question ||
    !Object.hasOwn(question.options, action.option)
  ) {
    throw new Error('Invalid answer for this question');
  }
  const answers = [...current.answers, action.option];
  return {
    ...current,
    answers,
    status: answers.length === questions.length ? 'completed' : 'playing',
  };
}

export async function changeFriendPreview(
  db: SQLiteDatabase,
  ownerId: string,
  action: FriendPreviewAction,
): Promise<FriendPreview> {
  let next!: PreviewRun;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const current = await readRun(tx, ownerId);
    next = updateRun(current, action);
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
