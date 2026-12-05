import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import { getMockOverview } from '../src/data/mock-store.ts';
import { getPracticeProgress } from '../src/data/practice-store.ts';
import { createDatabase } from './sqlite-fixture.mjs';

const now = Date.parse('2026-12-03T12:00:00Z');
const owner = 'student';

test('the preview resumes saved answers and the same deadline from a new connection', async (t) => {
  const { getWeeklyPreview, changeWeeklyPreview } =
    await import('../src/data/weekly-challenge-preview.ts');
  const directory = mkdtempSync(join(tmpdir(), 'exam-prep-weekly-preview-'));
  const filename = join(directory, 'preview.db');
  const db = createDatabase(t, filename);
  await migrateLocalDatabase(db);
  const started = await changeWeeklyPreview(
    db,
    owner,
    { kind: 'open', id: 'preview-1' },
    now,
  );
  assert.equal(started.deadline, now + 20 * 60_000);
  assert.equal('answerIndex' in started.questions[0], false);
  assert.equal('steps' in started.questions[0], false);
  await changeWeeklyPreview(
    db,
    owner,
    { kind: 'answer', id: 'preview-1', question: 1, option: 2 },
    now + 500,
  );

  const reopened = createDatabase(t, filename);
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  await migrateLocalDatabase(reopened);
  assert.equal(await getWeeklyPreview(reopened, 'another-student', now), null);
  const resumed = await changeWeeklyPreview(
    reopened,
    owner,
    { kind: 'open', id: 'other-id' },
    now + 1_000,
  );
  assert.equal(resumed.id, 'preview-1');
  assert.equal(resumed.deadline, started.deadline);
  assert.deepEqual(resumed.answers, [null, 2, null]);
});

test('preview submission reveals solutions and leaves mock scores and practice streak alone', async (t) => {
  const { getWeeklyPreview, changeWeeklyPreview, sampleWeeklyResult } =
    await import('../src/data/weekly-challenge-preview.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  assert.equal(sampleWeeklyResult.correctCount, 2);
  assert.equal(await getWeeklyPreview(db, owner, now), null);
  await changeWeeklyPreview(db, owner, { kind: 'open', id: 'first' }, now);
  await changeWeeklyPreview(
    db,
    owner,
    { kind: 'answer', id: 'first', question: 0, option: 2 },
    now + 1,
  );
  const submitted = await changeWeeklyPreview(
    db,
    owner,
    { kind: 'submit', id: 'first' },
    now + 2,
  );
  assert.equal(submitted.status, 'submitted');
  assert.equal(submitted.correctCount, 1);
  assert.ok(submitted.questions.every((question) => question.steps.length > 0));
  assert.deepEqual(
    await changeWeeklyPreview(
      db,
      owner,
      { kind: 'answer', id: 'first', question: 1, option: 1 },
      now + 3,
    ),
    submitted,
  );
  assert.deepEqual(await getMockOverview(db, owner, 'senior-waec', now), {
    hasActiveAttempt: false,
    latestScore: null,
  });
  assert.equal(
    (await getPracticeProgress(db, owner, 'senior-waec', new Date(now))).streak,
    0,
  );
});

test('a preview locks exactly at timeout and a completed run can be restarted', async (t) => {
  const { getWeeklyPreview, changeWeeklyPreview } =
    await import('../src/data/weekly-challenge-preview.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const started = await changeWeeklyPreview(
    db,
    owner,
    { kind: 'open', id: 'first' },
    now,
  );
  await changeWeeklyPreview(
    db,
    owner,
    { kind: 'answer', id: 'first', question: 0, option: 2 },
    started.deadline - 1,
  );
  const closed = await changeWeeklyPreview(
    db,
    owner,
    { kind: 'answer', id: 'first', question: 1, option: 1 },
    started.deadline,
  );
  assert.equal(closed.status, 'expired');
  assert.equal(closed.submittedAt, started.deadline);
  assert.deepEqual(closed.answers, [2, null, null]);
  assert.deepEqual(
    await getWeeklyPreview(db, owner, started.deadline + 1),
    closed,
  );
  const restarted = await changeWeeklyPreview(
    db,
    owner,
    { kind: 'restart', id: 'second' },
    started.deadline + 5,
  );
  assert.equal(restarted.status, 'in-progress');
  assert.equal(restarted.id, 'second');
  assert.deepEqual(restarted.answers, [null, null, null]);
  assert.deepEqual(
    await changeWeeklyPreview(
      db,
      owner,
      { kind: 'restart', id: 'third' },
      started.deadline + 6,
    ),
    restarted,
  );
});
