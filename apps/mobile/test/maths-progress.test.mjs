import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import {
  beginMockAttempt,
  loadMockResult,
  saveMockAnswer,
  submitMockAttempt,
} from '../src/data/mock-store.ts';
import {
  loadPracticeAttempt,
  openPracticeAttempt,
  recordPracticeAnswer,
} from '../src/data/practice-store.ts';
import { createDatabase } from './sqlite-fixture.mjs';

const owner = 'student';
const algebra = 'senior-waec-mathematics-algebra-v1';
const start = Date.parse('2026-12-02T12:00:00Z');
const perfect = [2, 0, 1, 2, 3];
const oneMiss = [0, 0, 1, 2, 3];

async function completePractice(db, id, answers, at, ownerId = owner) {
  await openPracticeAttempt(db, ownerId, algebra, id, new Date(at));
  for (const [index, answer] of answers.entries()) {
    await recordPracticeAnswer(db, ownerId, id, index, answer, new Date(at));
  }
  return loadPracticeAttempt(db, ownerId, id);
}

test('topic accuracy counts completed practice and recent mocks use original scores including expiry', async (t) => {
  const { getMathsProgress } = await import('../src/data/maths-progress.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  await completePractice(db, 'first', oneMiss, start);
  await completePractice(db, 'second', perfect, start + 1);
  await completePractice(db, 'other-student', perfect, start + 2, 'other');
  await openPracticeAttempt(db, owner, algebra, 'active', new Date(start + 3));
  await recordPracticeAnswer(db, owner, 'active', 0, 0, new Date(start + 3));

  await beginMockAttempt(db, owner, 'submitted', start);
  await saveMockAnswer(db, owner, 'submitted', 0, 2, start + 1);
  await submitMockAttempt(db, owner, 'submitted', start + 2);
  const timed = await beginMockAttempt(db, owner, 'timed-out', start + 3);
  await beginMockAttempt(db, 'other', 'other-mock', start);
  await submitMockAttempt(db, 'other', 'other-mock', start + 4);
  const summary = await getMathsProgress(db, owner, timed.deadline);
  assert.deepEqual(
    summary.topics.map(({ topic, correct, answered }) => [
      topic,
      correct,
      answered,
    ]),
    [['Algebra', 9, 10]],
  );
  assert.deepEqual(
    summary.recentMocks.map(({ id, correctCount, questionCount, expired }) => [
      id,
      correctCount,
      questionCount,
      expired,
    ]),
    [
      ['timed-out', 0, 8, true],
      ['submitted', 1, 8, false],
    ],
  );
  assert.equal(summary.mistakes.length, 8);
  assert.ok(
    summary.mistakes.every(
      (item) => item.source === 'mock' && item.attemptId === 'timed-out',
    ),
  );
});

test('a correct retry survives a reopen without changing either original score', async (t) => {
  const { getMathsProgress, checkMistakeAnswer } =
    await import('../src/data/maths-progress.ts');
  const directory = mkdtempSync(join(tmpdir(), 'exam-prep-review-'));
  const filename = join(directory, 'review.db');
  const db = createDatabase(t, filename);
  await migrateLocalDatabase(db);
  const originalPractice = await completePractice(
    db,
    'practice',
    oneMiss,
    start,
  );
  await beginMockAttempt(db, owner, 'mock', start);
  await saveMockAnswer(db, owner, 'mock', 0, 0, start + 1);
  const originalMock = await submitMockAttempt(db, owner, 'mock', start + 2);
  const summary = await getMathsProgress(db, owner);
  assert.equal(summary.mistakes.length, 9);
  const practiceMistake = summary.mistakes.find(
    ({ source }) => source === 'practice',
  );
  const mockMistake = summary.mistakes.find(
    ({ source, questionIndex }) => source === 'mock' && questionIndex === 0,
  );
  assert.equal('answerIndex' in practiceMistake, false);
  assert.equal('steps' in mockMistake, false);
  await assert.rejects(checkMistakeAnswer(db, 'other', practiceMistake, 2));
  await assert.rejects(checkMistakeAnswer(db, owner, mockMistake, 4));
  assert.equal(
    (await checkMistakeAnswer(db, owner, mockMistake, 0)).correct,
    false,
  );
  assert.equal((await getMathsProgress(db, owner)).mistakes.length, 9);
  for (const mistake of [practiceMistake, mockMistake, mockMistake]) {
    const correction = await checkMistakeAnswer(db, owner, mistake, 2);
    assert.equal(correction.correct, true);
    assert.ok(correction.question.steps.length >= 2);
  }

  const reopened = createDatabase(t, filename);
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  await migrateLocalDatabase(reopened);
  assert.deepEqual(
    await loadPracticeAttempt(reopened, owner, 'practice'),
    originalPractice,
  );
  assert.deepEqual(await loadMockResult(reopened, owner, 'mock'), originalMock);
  const after = await getMathsProgress(reopened, owner);
  assert.deepEqual(after.topics, summary.topics);
  assert.deepEqual(after.recentMocks, summary.recentMocks);
  assert.equal(after.mistakes.length, 7);
});

test('only the latest original outcome queues a question and a new miss can return after a correction', async (t) => {
  const { getMathsProgress, checkMistakeAnswer } =
    await import('../src/data/maths-progress.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  await completePractice(db, 'first', oneMiss, start);
  await completePractice(db, 'second', oneMiss, start + 1);
  const [latest, duplicate] = (await getMathsProgress(db, owner)).mistakes;
  assert.equal(duplicate, undefined);
  assert.equal(latest.attemptId, 'second');
  await checkMistakeAnswer(db, owner, latest, 2);
  assert.deepEqual((await getMathsProgress(db, owner)).mistakes, []);
  await completePractice(db, 'third', oneMiss, start + 2);
  await checkMistakeAnswer(db, owner, latest, 2);
  assert.equal(
    (await getMathsProgress(db, owner)).mistakes[0].attemptId,
    'third',
  );
  await completePractice(db, 'fourth', perfect, start + 3);
  assert.deepEqual((await getMathsProgress(db, owner)).mistakes, []);
});
