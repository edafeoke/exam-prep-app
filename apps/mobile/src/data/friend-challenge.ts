import type {
  FriendChallengePlayer,
  FriendChallengeView,
} from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';
import { seniorWaecMock, type MockSolution } from './senior-waec-mock.ts';
import { countCorrectAnswers } from './timed-assessment.ts';

/**
 * Question packs bundled with the app. A challenge stores the pack id and
 * question positions, so every player answers the same questions offline.
 * Keep ids stable; add a new id instead of changing a pack.
 */
const questionSets: Record<string, readonly MockSolution[]> = {
  'senior-waec-maths-v1': seniorWaecMock.questions,
};
export const defaultChallengeSet = 'senior-waec-maths-v1';
export const challengeSubject = seniorWaecMock.subject;
export const challengeExam = seniorWaecMock.exam;
export const challengeQuestionCount = 5;

/** Picks distinct question positions from a pack, in a random order. */
export function pickChallengeQuestions(
  setId = defaultChallengeSet,
  count = challengeQuestionCount,
  random = Math.random,
) {
  const positions = (questionSets[setId] ?? []).map((_, index) => index);
  for (let index = positions.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [positions[index], positions[swap]] = [positions[swap]!, positions[index]!];
  }
  return positions.slice(0, count);
}

/** The challenge's questions, or null when this app version lacks the pack. */
export function challengeQuestions(
  challenge: Pick<FriendChallengeView, 'questionSet' | 'questionIndices'>,
) {
  const set = questionSets[challenge.questionSet];
  if (!set) return null;
  const questions = challenge.questionIndices.map((index) => set[index]);
  return questions.every(Boolean) ? (questions as MockSolution[]) : null;
}

// Same letters as student codes: no 0/O, 1/I/L or 5/S.
const codeAlphabet = '234679ABCDEFGHJKMNPQRTUVWXYZ';

/** Reads an invite code as people type it. Null when it can't be one. */
export function normalizeInviteCode(input: string) {
  const compact = input.toUpperCase().replace(/[\s-]/g, '');
  if (compact.length !== 8) return null;
  for (const character of compact)
    if (!codeAlphabet.includes(character)) return null;
  return `${compact.slice(0, 4)}-${compact.slice(4)}`;
}

/** A website link that opens the challenge, or null without a website. */
export function challengeInviteUrl(
  websiteUrl: string | undefined,
  code: string,
) {
  if (!websiteUrl) return null;
  const url = new URL('/join', websiteUrl);
  url.searchParams.set('challenge', code);
  return url.toString();
}

export function challengeInviteMessage({
  appName,
  code,
  link,
}: {
  appName: string;
  code: string;
  link: string | null;
}) {
  const parts = [
    `I challenge you to a ${challengeQuestionCount}-question Maths battle on ${appName}! ⚔️`,
    `Join with code ${code}.`,
  ];
  if (link) parts.push(link);
  return parts.join(' ');
}

/**
 * Names that tell players apart. Accounts don't have public names yet, so
 * friends are numbered in the order they joined.
 */
export function playerLabels(players: readonly FriendChallengePlayer[]) {
  let friend = 0;
  const others = players.filter((player) => !player.you).length;
  return players.map((player) => {
    if (player.you) return 'You';
    friend += 1;
    return others === 1 ? 'Your friend' : `Friend ${friend}`;
  });
}

export type ChallengeOutcome = 'win' | 'draw' | 'loss';

/** How you did against the best friend's score, once both are known. */
export function challengeOutcome(
  players: readonly FriendChallengePlayer[],
): ChallengeOutcome | null {
  const you = players.find((player) => player.you)?.score;
  const others = players
    .filter((player) => !player.you && player.score !== null)
    .map((player) => player.score!);
  if (you === null || you === undefined || others.length === 0) return null;
  const best = Math.max(...others);
  return you > best ? 'win' : you === best ? 'draw' : 'loss';
}

const answersKey = (ownerId: string, challengeId: string) =>
  `friend-challenge-answers-v1:${ownerId}:${challengeId}`;

/** Answers given so far, kept so a player can leave and carry on later. */
export async function readChallengeAnswers(
  db: SQLiteDatabase,
  ownerId: string,
  challengeId: string,
): Promise<number[]> {
  const saved = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    answersKey(ownerId, challengeId),
  );
  return saved ? (JSON.parse(saved.value) as number[]) : [];
}

export async function saveChallengeAnswer(
  db: SQLiteDatabase,
  ownerId: string,
  challengeId: string,
  index: number,
  option: number,
) {
  let answers: number[] = [];
  await db.withExclusiveTransactionAsync(async (tx) => {
    answers = await readChallengeAnswers(tx, ownerId, challengeId);
    // Only the next question can be answered; repeats keep the first answer.
    if (index !== answers.length) return;
    answers = [...answers, option];
    await tx.runAsync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      answersKey(ownerId, challengeId),
      JSON.stringify(answers),
    );
  });
  return answers;
}

export function challengeScore(
  questions: readonly MockSolution[],
  answers: readonly number[],
) {
  return countCorrectAnswers(questions, answers);
}
