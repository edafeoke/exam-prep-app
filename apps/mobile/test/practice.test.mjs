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
  assert.deepEqual(await getPracticeTopics(db, 'guest', null), []);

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

test('free practice stops at the daily limit per subject and resets the next study day', async (t) => {
  const { getPracticeUsedToday } =
    await import('../src/data/practice-store.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const today = new Date('2026-12-06T10:00:00Z');
  const tomorrow = new Date('2026-12-07T10:00:00Z');
  const [algebra, numbers] = await getPracticeTopics(
    db,
    'student',
    'senior-waec',
  );
  const first = await openPracticeAttempt(
    db,
    'student',
    algebra.id,
    'a-1',
    today,
  );
  for (let index = 0; index < 3; index += 1) {
    await recordPracticeAnswer(db, 'student', first.id, index, 0, today, 4);
  }
  const second = await openPracticeAttempt(
    db,
    'student',
    numbers.id,
    'a-2',
    today,
  );
  await recordPracticeAnswer(db, 'student', second.id, 0, 0, today, 4);
  assert.equal(
    await getPracticeUsedToday(db, 'student', algebra.subject, today),
    4,
  );
  // Same subject: the fifth answer is refused and nothing is saved.
  await assert.rejects(
    recordPracticeAnswer(db, 'student', second.id, 1, 0, today, 4),
    { name: 'PracticeLimitReached' },
  );
  assert.deepEqual(
    (await loadPracticeAttempt(db, 'student', second.id)).answers,
    [0],
  );
  // Resubmitting a saved answer is not a new question.
  await recordPracticeAnswer(db, 'student', second.id, 0, 0, today, 4);
  // Premium (no limit) and the next study day both continue.
  await recordPracticeAnswer(db, 'student', second.id, 1, 0, today, null);
  await recordPracticeAnswer(db, 'student', second.id, 2, 0, tomorrow, 4);
  assert.equal(
    await getPracticeUsedToday(db, 'student', algebra.subject, tomorrow),
    1,
  );
  assert.equal(
    await getPracticeUsedToday(db, 'other', algebra.subject, today),
    0,
  );
});

test('a streak day needs five answers, Premium freezes one missed day a week, and badges stay earned', async (t) => {
  const { getStreakSummary } = await import('../src/data/streak.ts');
  const { recordPracticeAnswer: answer } =
    await import('../src/data/practice-store.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const [algebra, numbers] = await getPracticeTopics(db, 's', 'senior-waec');
  const at = (day) => new Date(`${day}T10:00:00Z`);
  // Four answers on day one: not yet a streak day.
  const a = await openPracticeAttempt(
    db,
    's',
    algebra.id,
    'a',
    at('2027-01-01'),
  );
  for (let i = 0; i < 4; i += 1)
    await answer(db, 's', a.id, i, 0, at('2027-01-01'));
  let summary = await getStreakSummary(db, 's', {
    premium: false,
    now: at('2027-01-01'),
  });
  assert.equal(summary.streak, 0);
  assert.equal(summary.answeredToday, 4);
  assert.equal(summary.doneToday, false);
  // The fifth answer, from another set, counts the day.
  const b = await openPracticeAttempt(
    db,
    's',
    numbers.id,
    'b',
    at('2027-01-01'),
  );
  await answer(db, 's', b.id, 0, 0, at('2027-01-01'));
  summary = await getStreakSummary(db, 's', {
    premium: false,
    now: at('2027-01-01'),
  });
  assert.deepEqual([summary.streak, summary.doneToday], [1, true]);

  // Seed six more active days directly, then skip 2027-01-08.
  for (const day of ['02', '03', '04', '05', '06', '07']) {
    await db.runAsync(
      "INSERT INTO practice_daily_usage VALUES ('s', 'General Mathematics', ?, 5)",
      `2027-01-${day}`,
    );
  }
  summary = await getStreakSummary(db, 's', {
    premium: false,
    now: at('2027-01-07'),
  });
  assert.equal(summary.streak, 7);
  assert.deepEqual(summary.badges, [7]);
  assert.equal(summary.nextBadge, 30);

  // A free student misses the 8th: the streak ends on the 9th.
  assert.equal(
    (await getStreakSummary(db, 's', { premium: false, now: at('2027-01-09') }))
      .streak,
    0,
  );
  // Premium on the 9th covers the 8th once; the badge was kept anyway.
  summary = await getStreakSummary(db, 's', {
    premium: true,
    now: at('2027-01-09'),
  });
  assert.deepEqual(
    [
      summary.streak,
      summary.frozeYesterday,
      summary.freezeReady,
      summary.badges,
    ],
    [7, true, false, [7]],
  );
  // A second miss within the week is not covered.
  await db.runAsync(
    "INSERT INTO practice_daily_usage VALUES ('s', 'General Mathematics', '2027-01-09', 5)",
  );
  assert.equal(
    (await getStreakSummary(db, 's', { premium: true, now: at('2027-01-11') }))
      .streak,
    0,
  );
});

test('evening reminders skip tonight once today counts and queue the next evenings', async () => {
  const { planStreakReminders } =
    await import('../src/data/streak-reminder.ts');
  const afternoon = new Date('2027-01-05T13:00:00Z'); // 2 pm Lagos
  const pending = planStreakReminders(
    { streak: 4, doneToday: false, answeredToday: 2 },
    afternoon,
  );
  assert.deepEqual(
    pending.map(({ at }) => new Date(at).toISOString()),
    [
      '2027-01-05T18:00:00.000Z',
      '2027-01-06T18:00:00.000Z',
      '2027-01-07T18:00:00.000Z',
    ],
  );
  assert.match(pending[0].title, /4-day streak/);
  assert.match(pending[0].body, /3 more questions/);
  const done = planStreakReminders(
    { streak: 5, doneToday: true, answeredToday: 6 },
    afternoon,
  );
  assert.equal(done[0].at, Date.parse('2027-01-06T18:00:00Z'));
  // After 7 pm, tonight's reminder is already past.
  const late = planStreakReminders(
    { streak: 0, doneToday: false, answeredToday: 0 },
    new Date('2027-01-05T20:00:00Z'),
  );
  assert.equal(late.length, 2);
});

test('a signed-in student’s finished set is queued for the server; a guest’s is not', async (t) => {
  const { syncBatchSchema } = await import('@exam-prep/validation');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const now = new Date('2026-12-01T19:00:00Z');
  const attemptId = '0b0e7f5e-8a9c-4c1d-9a51-3f1f4f0e6a11';
  const finish = async (owner, id) => {
    const [topic] = await getPracticeTopics(db, owner, 'senior-waec');
    const attempt = await openPracticeAttempt(db, owner, topic.id, id, now);
    for (let index = 0; index < attempt.questions.length; index += 1)
      await recordPracticeAnswer(db, owner, attempt.id, index, 0, now);
  };
  await finish('guest', 'guest-attempt');
  await finish('student-1', attemptId);
  const rows = await db.getAllAsync('SELECT user_id, event FROM outbox');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].user_id, 'student-1');
  const event = JSON.parse(rows[0].event);
  assert.equal(event.id, attemptId);
  assert.equal(event.kind, 'practice-finished');
  assert.equal(event.payload.exam, 'senior-waec');
  assert.equal(event.payload.questions, 5);
  assert.ok(syncBatchSchema.safeParse({ events: [event] }).success);
});
