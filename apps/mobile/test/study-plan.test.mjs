import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import {
  openPracticeAttempt,
  recordPracticeAnswer,
} from '../src/data/practice-store.ts';
import { installQuestionPack } from '../src/data/question-pack-store.ts';
import { getStudyDay } from '../src/data/study-calendar.ts';
import { createDatabase } from './sqlite-fixture.mjs';

const owner = 'student';
const algebra = 'senior-waec-mathematics-algebra-v1';
const numbers = 'senior-waec-mathematics-numeration-v1';
const morning = new Date('2026-12-02T09:00:00Z');
const midnight = new Date('2026-12-02T23:00:00Z');

async function finish(db, set, id, time, correct = true, student = owner) {
  const attempt = await openPracticeAttempt(db, student, set, id, time);
  for (const [index, question] of attempt.questions.entries()) {
    if (index >= attempt.answers.length) {
      await recordPracticeAnswer(
        db,
        student,
        attempt.id,
        index,
        correct ? question.answerIndex : (question.answerIndex + 1) % 4,
        time,
      );
    }
  }
}

test('a new student gets an untried set and low accuracy outranks an untried topic on a later day', async (t) => {
  const { getDailyStudyPlan } = await import('../src/data/study-plan.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);

  const first = await getDailyStudyPlan(db, owner, getStudyDay(morning));
  assert.equal(first.setId, algebra);
  assert.equal(first.reason, 'untried');
  assert.equal(first.status, 'ready');
  assert.equal(first.questionCount, 5);
  await finish(db, algebra, 'weak-algebra', morning, false);

  const next = await getDailyStudyPlan(db, owner, getStudyDay(midnight));
  assert.equal(next.setId, algebra);
  assert.equal(next.reason, 'weak');
  const other = await getDailyStudyPlan(db, 'other', getStudyDay(midnight));
  assert.equal(other.reason, 'untried');
});

test('only completing the assigned set on the same Lagos day meets the goal and it survives reopening', async (t) => {
  const { getDailyStudyPlan } = await import('../src/data/study-plan.ts');
  const directory = mkdtempSync(join(tmpdir(), 'exam-prep-plan-'));
  const filename = join(directory, 'plan.db');
  const db = createDatabase(t, filename);
  await migrateLocalDatabase(db);
  const day = getStudyDay(morning);
  const plan = await getDailyStudyPlan(db, owner, day);

  await finish(db, numbers, 'other-set', morning);
  assert.equal((await getDailyStudyPlan(db, owner, day)).setId, plan.setId);
  assert.equal((await getDailyStudyPlan(db, owner, day)).status, 'ready');
  const started = await openPracticeAttempt(
    db,
    owner,
    plan.setId,
    'planned',
    morning,
  );
  await recordPracticeAnswer(db, owner, started.id, 0, 2, morning);
  assert.equal((await getDailyStudyPlan(db, owner, day)).status, 'in-progress');

  const reopened = createDatabase(t, filename);
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  await migrateLocalDatabase(reopened);
  const resumed = await openPracticeAttempt(
    reopened,
    owner,
    plan.setId,
    'spare',
    morning,
  );
  assert.equal(resumed.id, started.id);
  assert.deepEqual(resumed.answers, [2]);
  await finish(reopened, plan.setId, 'unused', morning);
  assert.equal(
    (await getDailyStudyPlan(reopened, owner, day)).status,
    'complete',
  );
  assert.equal(
    (await getDailyStudyPlan(reopened, owner, getStudyDay(midnight))).status,
    'ready',
  );
});

test('midnight in Lagos generates a new plan that can recommend an unfinished set', async (t) => {
  const { getDailyStudyPlan } = await import('../src/data/study-plan.ts');
  const { getNextStudyDayStart } =
    await import('../src/data/study-calendar.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const justBefore = new Date(midnight.getTime() - 1);
  assert.equal(getNextStudyDayStart(justBefore), midnight.getTime());
  assert.equal(
    getNextStudyDayStart(midnight),
    Date.parse('2026-12-03T23:00:00Z'),
  );
  const yesterday = await getDailyStudyPlan(db, owner, getStudyDay(justBefore));
  await openPracticeAttempt(db, owner, numbers, 'across-midnight', justBefore);
  const today = await getDailyStudyPlan(db, owner, getStudyDay(midnight));
  assert.notEqual(today.studyDay, yesterday.studyDay);
  assert.equal(today.setId, numbers);
  assert.equal(today.reason, 'resume');
  assert.equal(today.status, 'in-progress');
  await finish(db, numbers, 'unused', midnight);
  assert.equal(
    (await getDailyStudyPlan(db, owner, getStudyDay(midnight))).status,
    'complete',
  );
  assert.equal(
    (await getDailyStudyPlan(db, owner, getStudyDay(justBefore))).status,
    'ready',
  );
});

test('replacing a downloaded pack keeps a resumable recommendation and otherwise chooses available content', async (t) => {
  const { getDailyStudyPlan } = await import('../src/data/study-plan.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const pack = (version) => ({
    version,
    publishedAt: morning.toISOString(),
    mock: [],
    practice: [
      {
        topic: 'Advanced equations',
        questions: [
          {
            prompt: 'Solve 2x = 12.',
            options: ['2', '3', '6', '12'],
            answerIndex: 2,
            steps: ['Divide both sides by 2.', 'This gives x = 6.'],
          },
        ],
      },
    ],
  });
  await installQuestionPack(db, pack(1));
  const day = getStudyDay(morning);
  const first = await getDailyStudyPlan(db, owner, day);
  const guest = await getDailyStudyPlan(db, 'guest', day);
  assert.equal(first.setId, 'downloaded-maths-1-1');
  assert.equal(guest.setId, first.setId);
  await openPracticeAttempt(db, owner, first.setId, 'old-active', morning);
  await installQuestionPack(db, pack(2));
  assert.equal((await getDailyStudyPlan(db, owner, day)).setId, first.setId);
  const current = await getDailyStudyPlan(db, 'guest', day);
  assert.equal(current.setId, 'downloaded-maths-2-1');
  assert.equal(current.status, 'ready');
});
