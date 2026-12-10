import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createDatabase } from './sqlite-fixture.mjs';

const exam = 'senior-waec';
const owner = 'student';
const start = Date.parse('2026-12-02T12:00:00Z');
const deadline = Date.parse('2026-12-02T12:12:00Z');

async function setup(t, filename) {
  const schema = await import('../src/data/local-schema.ts');
  const store = await import('../src/data/mock-store.ts');
  const db = createDatabase(t, filename);
  await schema.migrateLocalDatabase(db);
  return { db, store };
}

test('a version 2 device keeps its exam and practice history during upgrade', async (t) => {
  const db = createDatabase(t);
  const { migratePracticeDatabase, loadPracticeAttempt } =
    await import('../src/data/practice-store.ts');
  await db.execAsync(`
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT INTO settings VALUES ('selected-exam:student', 'senior-waec');
    CREATE TABLE exam_catalog (slug TEXT PRIMARY KEY, name TEXT NOT NULL);
    INSERT INTO exam_catalog VALUES ('senior-waec', 'Senior WAEC');
    PRAGMA user_version = 2;
  `);
  await migratePracticeDatabase(db);
  await db.runAsync(
    'INSERT INTO practice_attempts (id, owner_id, set_id, started_at) VALUES (?, ?, ?, ?)',
    'practice-id',
    owner,
    'senior-waec-mathematics-algebra-v1',
    new Date().toISOString(),
  );
  const { migrateLocalDatabase } = await import('../src/data/local-schema.ts');

  await migrateLocalDatabase(db);
  await migrateLocalDatabase(db);
  assert.equal(
    (await db.getFirstAsync('PRAGMA user_version')).user_version,
    11,
  );
  assert.deepEqual(
    await db.getFirstAsync(
      'SELECT name, confirmed_start_date FROM exam_catalog',
    ),
    {
      name: 'Senior WAEC',
      confirmed_start_date: null,
    },
  );
  assert.equal(
    (await db.getFirstAsync('SELECT value FROM settings')).value,
    exam,
  );
  assert.deepEqual(
    (await loadPracticeAttempt(db, owner, 'practice-id')).answers,
    [],
  );

  const { beginMockAttempt } = await import('../src/data/mock-store.ts');
  assert.equal(
    (await beginMockAttempt(db, owner, 'new-mock', start)).status,
    'in-progress',
  );
});

test('a mock resumes from disk with the original deadline and the latest saved answer per question', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'exam-prep-mock-'));
  const filename = join(directory, 'mock.db');
  const { db, store } = await setup(t, filename);
  const first = await store.beginMockAttempt(db, owner, 'first', start);
  await store.saveMockAnswer(db, owner, first.id, 3, 1, start + 1);
  await store.saveMockAnswer(db, owner, first.id, 3, 2, start + 2);
  await store.saveMockAnswer(db, owner, first.id, 7, 0, start + 3);

  const reopened = await setup(t, filename);
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const resumed = await store.beginMockAttempt(
    reopened.db,
    owner,
    'unused',
    start + 60_000,
  );
  assert.equal(resumed.id, first.id);
  assert.equal(resumed.deadline, deadline);
  assert.deepEqual(resumed.answers, [null, null, null, 2, null, null, null, 0]);
  assert.deepEqual(Object.keys(resumed.questions[0]).sort(), [
    'options',
    'prompt',
  ]);
  await assert.rejects(store.loadMockResult(reopened.db, owner, first.id));
  assert.equal(
    (await store.getMockOverview(reopened.db, owner, exam, start + 60_000))
      .latestScore,
    null,
  );
});

test('submission locks answers and reveals worked solutions for correct, incorrect and unanswered questions', async (t) => {
  const { db, store } = await setup(t);
  await store.beginMockAttempt(db, owner, 'mock-id', start);
  await store.saveMockAnswer(db, owner, 'mock-id', 0, 2, start + 1);
  await store.saveMockAnswer(db, owner, 'mock-id', 1, 0, start + 2);
  const result = await store.submitMockAttempt(db, owner, 'mock-id', start + 3);
  assert.equal(result.status, 'submitted');
  assert.equal(result.correctCount, 1);
  assert.equal(result.answers[2], null);
  assert.deepEqual(
    result.questions.map(({ options, answerIndex }) => options[answerIndex]),
    ['6', '44', '₦14,535', '12 cm', '14', '1/12', '−2', '63π cm³'],
  );
  assert.ok(result.questions.every(({ steps }) => steps.length >= 2));
  assert.deepEqual(
    await store.saveMockAnswer(db, owner, 'mock-id', 1, 1, start + 4),
    result,
  );
  assert.deepEqual(
    await store.submitMockAttempt(db, owner, 'mock-id', start + 5),
    result,
  );
  assert.deepEqual(await store.loadMockResult(db, owner, 'mock-id'), result);
});

test('the exact deadline excludes late answers and closing the app cannot extend a mock', async (t) => {
  const { db, store } = await setup(t);
  await store.beginMockAttempt(db, owner, 'deadline-id', start);
  await store.saveMockAnswer(db, owner, 'deadline-id', 0, 2, deadline - 1);
  const expired = await store.saveMockAnswer(
    db,
    owner,
    'deadline-id',
    1,
    1,
    deadline,
  );
  assert.equal(expired.status, 'expired');
  assert.equal(expired.submittedAt, deadline);
  assert.equal(expired.correctCount, 1);
  assert.equal(expired.answers[1], null);

  await store.beginMockAttempt(db, 'other', 'closed-id', start);
  await store.saveMockAnswer(db, 'other', 'closed-id', 0, 2, start + 1);
  const overview = await store.getMockOverview(
    db,
    'other',
    exam,
    deadline + 60_000,
  );
  assert.equal(overview.hasActiveAttempt, false);
  assert.deepEqual(overview.latestScore, {
    id: 'closed-id',
    correctCount: 1,
    questionCount: 8,
  });
  const result = await store.loadMockResult(db, 'other', 'closed-id');
  assert.equal(result.status, 'expired');
  assert.equal(result.submittedAt, deadline);
});

test('Home gets the latest submitted score for the current profile and exam', async (t) => {
  const { db, store } = await setup(t);
  await store.beginMockAttempt(db, owner, 'higher', start);
  await store.saveMockAnswer(db, owner, 'higher', 0, 2, start + 1);
  await store.submitMockAttempt(db, owner, 'higher', start + 2);
  await store.beginMockAttempt(db, owner, 'lower', start + 3);
  const whileActive = await store.getMockOverview(db, owner, exam, start + 4);
  assert.equal(whileActive.hasActiveAttempt, true);
  assert.equal(whileActive.latestScore.correctCount, 1);
  await store.submitMockAttempt(db, owner, 'lower', start + 5);
  assert.deepEqual(
    (await store.getMockOverview(db, owner, exam, start + 6)).latestScore,
    {
      id: 'lower',
      correctCount: 0,
      questionCount: 8,
    },
  );
  assert.equal(
    (await store.getMockOverview(db, 'another-student', exam, start + 6))
      .latestScore,
    null,
  );
  assert.equal(
    (await store.getMockOverview(db, owner, 'junior-waec', start + 6))
      .latestScore,
    null,
  );
  await assert.rejects(store.loadMockResult(db, 'another-student', 'lower'));
});

test('a signed-in student’s finished mock is queued once, including one that ran out of time', async (t) => {
  const { syncBatchSchema } = await import('@exam-prep/validation');
  const { migrateLocalDatabase } = await import('../src/data/local-schema.ts');
  const { beginMockAttempt, submitMockAttempt, settleExpiredMock } =
    await import('../src/data/mock-store.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const first = 'aa9a2f3c-6c55-4f0e-9a1e-0d6f0b3a8c01';
  const second = 'bb9a2f3c-6c55-4f0e-9a1e-0d6f0b3a8c02';
  const start = Date.parse('2026-12-01T09:00:00Z');
  await beginMockAttempt(db, 'student-1', first, start);
  await submitMockAttempt(db, 'student-1', first, start + 60_000);
  await submitMockAttempt(db, 'student-1', first, start + 120_000);
  await beginMockAttempt(db, 'student-1', second, start + 180_000);
  await settleExpiredMock(db, 'student-1', 'senior-waec', start + 24 * 60 * 60_000);
  await beginMockAttempt(db, 'guest', 'guest-mock', start);
  await submitMockAttempt(db, 'guest', 'guest-mock', start + 60_000);
  const events = (await db.getAllAsync('SELECT event FROM outbox ORDER BY created_at'))
    .map(({ event }) => JSON.parse(event));
  assert.deepEqual(events.map((e) => [e.id, e.kind, e.payload.expired]), [
    [first, 'mock-finished', false],
    [second, 'mock-finished', true],
  ]);
  assert.ok(syncBatchSchema.safeParse({ events }).success);
});
