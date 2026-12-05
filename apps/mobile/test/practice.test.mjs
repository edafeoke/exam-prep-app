import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  getPracticeProgress,
  getPracticeTopics,
  loadPracticeAttempt,
  openPracticeAttempt,
  recordPracticeAnswer,
} from '../src/data/practice-store.ts';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import { seniorWaecMathSets } from '../src/data/senior-waec-math.ts';
import { getStudyDay, getStudyStreak } from '../src/data/study-calendar.ts';

import { createDatabase } from './sqlite-fixture.mjs';

test('local practice resumes, rejects edits to submitted answers and counts a completed set exactly once', async (t) => {
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  await migrateLocalDatabase(db);
  const now = new Date('2026-12-01T19:00:00Z');
  const topics = await getPracticeTopics(db, 'guest', 'senior-waec');
  assert.deepEqual(
    topics.map(({ topic, questionCount }) => [topic, questionCount]),
    [
      ['Algebra', 5],
      ['Numbers and numeration', 5],
    ],
  );
  assert.deepEqual(await getPracticeTopics(db, 'guest', 'junior-waec'), []);

  const id = topics[0].id;
  const first = await openPracticeAttempt(db, 'guest', id, 'attempt-1', now);
  assert.equal(first.answers.length, 0);
  const partial = await recordPracticeAnswer(db, 'guest', first.id, 0, 0, now);
  assert.deepEqual(partial.answers, [0]);
  assert.equal(partial.completedAt, null);
  assert.equal(
    (await getPracticeProgress(db, 'guest', 'senior-waec', now)).streak,
    0,
  );
  const resumed = await openPracticeAttempt(db, 'guest', id, 'unused-id', now);
  assert.equal(resumed.id, first.id);
  assert.deepEqual(resumed.answers, [0]);
  await assert.rejects(recordPracticeAnswer(db, 'guest', first.id, 0, 1, now));
  await assert.rejects(recordPracticeAnswer(db, 'guest', first.id, 2, 0, now));
  await assert.rejects(loadPracticeAttempt(db, 'someone-else', first.id));

  for (const [index, selected] of [
    [1, 0],
    [2, 1],
    [3, 2],
    [4, 3],
  ]) {
    await recordPracticeAnswer(db, 'guest', first.id, index, selected, now);
  }
  const final = await recordPracticeAnswer(db, 'guest', first.id, 4, 3, now);
  assert.equal(final.completedAt, now.toISOString());
  assert.equal(final.correctCount, 4);
  assert.equal(
    (await getPracticeTopics(db, 'guest', 'senior-waec'))[0].latestResultId,
    first.id,
  );
  assert.deepEqual(await getPracticeProgress(db, 'guest', 'senior-waec', now), {
    setsToday: 1,
    answered: 5,
    correct: 4,
    streak: 1,
  });
  assert.deepEqual(
    await getPracticeProgress(db, 'someone-else', 'senior-waec', now),
    {
      setsToday: 0,
      answered: 0,
      correct: 0,
      streak: 0,
    },
  );
  const next = await openPracticeAttempt(db, 'guest', id, 'attempt-2', now);
  assert.equal(next.id, 'attempt-2');
  assert.equal(next.answers.length, 0);
  for (const [index, question] of next.questions.entries()) {
    await recordPracticeAnswer(
      db,
      'guest',
      next.id,
      index,
      question.answerIndex,
      now,
    );
  }
  assert.deepEqual(await getPracticeProgress(db, 'guest', 'senior-waec', now), {
    setsToday: 2,
    answered: 10,
    correct: 9,
    streak: 1,
  });
  assert.deepEqual(await getPracticeProgress(db, 'guest', 'junior-waec', now), {
    setsToday: 0,
    answered: 0,
    correct: 0,
    streak: 1,
  });
});

test('study days roll over at midnight in Lagos and a streak credits each consecutive day once', () => {
  assert.equal(getStudyDay(new Date('2026-12-31T22:59:59Z')), '2026-12-31');
  assert.equal(getStudyDay(new Date('2026-12-31T23:00:00Z')), '2027-01-01');
  const days = [
    '2027-01-01',
    '2026-12-31',
    '2026-12-31',
    '2026-12-30',
    '2026-12-27',
  ];
  assert.equal(getStudyStreak(days, '2027-01-01'), 3);
  assert.equal(getStudyStreak(days, '2027-01-02'), 3);
  assert.equal(getStudyStreak(days, '2027-01-03'), 0);
});

test('both bundled sets give the intended answers and step-by-step feedback for all options', () => {
  const expected = [
    ['7', '5x − 19', '(x − 7)(x + 4)', '4', '₦150'],
    ['11/24', '₦5,400', '₦11,000', '3.84 × 10⁻⁴', '₦5,400'],
  ];
  assert.deepEqual(
    seniorWaecMathSets.map((set) =>
      set.questions.map((question) => question.options[question.answerIndex]),
    ),
    expected,
  );
  for (const { questions } of seniorWaecMathSets) {
    for (const question of questions) {
      assert.ok(question.steps.length >= 2);
      assert.equal(new Set(question.options).size, question.options.length);
      for (const [index] of question.options.entries()) {
        if (index !== question.answerIndex) assert.ok(question.feedback[index]);
      }
    }
  }
});

test('a new SQLite connection can reopen a completed result and its Home progress', async (t) => {
  const workdir = mkdtempSync(join(tmpdir(), 'exam-prep-practice-'));
  const filename = join(workdir, 'practice.db');
  const db = createDatabase(t, filename);
  await migrateLocalDatabase(db);
  const now = new Date('2026-12-01T10:00:00Z');
  const [topic] = await getPracticeTopics(db, 'guest', 'senior-waec');
  const attempt = await openPracticeAttempt(
    db,
    'guest',
    topic.id,
    'persisted-id',
    now,
  );
  for (const [index, question] of attempt.questions.entries()) {
    await recordPracticeAnswer(
      db,
      'guest',
      attempt.id,
      index,
      question.answerIndex,
      now,
    );
  }

  const reopened = createDatabase(t, filename);
  t.after(() => rmSync(workdir, { recursive: true, force: true }));
  await migrateLocalDatabase(reopened);
  assert.equal(
    (await loadPracticeAttempt(reopened, 'guest', attempt.id)).correctCount,
    5,
  );
  assert.deepEqual(
    await getPracticeProgress(reopened, 'guest', 'senior-waec', now),
    {
      setsToday: 1,
      answered: 5,
      correct: 5,
      streak: 1,
    },
  );
});
