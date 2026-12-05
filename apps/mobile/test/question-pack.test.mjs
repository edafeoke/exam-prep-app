import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDatabase } from './sqlite-fixture.mjs';

const exam = 'senior-waec';

function pack(version, prompt) {
  const question = {
    prompt,
    options: ['4', '5', '6', '7'],
    answerIndex: 2,
    steps: ['Add 3 to both sides.', 'Divide both sides by 2 to get 6.'],
  };
  return {
    version,
    publishedAt: '2026-12-02T12:00:00.000Z',
    practice: [{ topic: 'Equations', questions: [question] }],
    mock: [question],
  };
}

test('a newer pack adds offline content without replacing a saved practice or mock attempt', async (t) => {
  const { migrateLocalDatabase } = await import('../src/data/local-schema.ts');
  const { installQuestionPack } =
    await import('../src/data/question-pack-store.ts');
  const { getPracticeTopics, openPracticeAttempt, recordPracticeAnswer } =
    await import('../src/data/practice-store.ts');
  const { beginMockAttempt, submitMockAttempt, loadMockResult } =
    await import('../src/data/mock-store.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);

  await installQuestionPack(db, pack(1, 'Version one'));
  const [first] = (await getPracticeTopics(db, 'guest', exam)).filter(
    ({ topic }) => topic === 'Equations',
  );
  let practice = await openPracticeAttempt(db, 'guest', first.id, 'practice-1');
  assert.equal(practice.questions[0].prompt, 'Version one');
  const startedAt = 1000;
  const mock = await beginMockAttempt(db, 'guest', 'mock-1', startedAt);
  assert.equal(mock.questions[0].prompt, 'Version one');

  await installQuestionPack(db, pack(2, 'Version two'));
  await installQuestionPack(db, pack(1, 'Older download arrived late'));
  const topics = await getPracticeTopics(db, 'guest', exam);
  const [current] = topics.filter(
    ({ topic, canStart }) => topic === 'Equations' && canStart,
  );
  const [retired] = topics.filter(
    ({ topic, canStart }) => topic === 'Equations' && !canStart,
  );
  assert.equal(retired.hasActiveAttempt, true);
  assert.equal(
    (await openPracticeAttempt(db, 'guest', retired.id, 'unused')).id,
    'practice-1',
  );
  practice = await recordPracticeAnswer(db, 'guest', 'practice-1', 0, 2);
  assert.equal(practice.correctCount, 1);
  assert.equal(practice.questions[0].prompt, 'Version one');
  await assert.rejects(
    openPracticeAttempt(db, 'guest', retired.id, 'cannot-restart'),
  );
  assert.equal(
    (await openPracticeAttempt(db, 'guest', current.id, 'practice-2'))
      .questions[0].prompt,
    'Version two',
  );
  assert.equal(
    (await beginMockAttempt(db, 'guest', 'unused', startedAt + 1)).questions[0]
      .prompt,
    'Version one',
  );
  await submitMockAttempt(db, 'guest', mock.id, startedAt + 2);
  assert.equal(
    (await loadMockResult(db, 'guest', mock.id)).questions[0].prompt,
    'Version one',
  );
  assert.equal(
    (await beginMockAttempt(db, 'guest', 'mock-2', startedAt + 3)).questions[0]
      .prompt,
    'Version two',
  );
  assert.ok(topics.some(({ topic }) => topic === 'Algebra'));
});

test('a malformed download leaves the last good pack installed', async (t) => {
  const { migrateLocalDatabase } = await import('../src/data/local-schema.ts');
  const { installQuestionPack, getInstalledQuestionPack } =
    await import('../src/data/question-pack-store.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  await installQuestionPack(db, pack(1, 'Original content'));
  const badPack = pack(2, 'Invalid answer');
  badPack.mock[0].answerIndex = 4;
  await assert.rejects(installQuestionPack(db, badPack));
  assert.equal((await getInstalledQuestionPack(db)).version, 1);
});
