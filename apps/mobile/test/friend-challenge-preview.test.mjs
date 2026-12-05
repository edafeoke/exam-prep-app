import assert from 'node:assert/strict';
import { test } from 'node:test';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import { getWeeklyPreview } from '../src/data/weekly-challenge-preview.ts';
import { createDatabase } from './sqlite-fixture.mjs';

test('a saved sample invite must be accepted before the questions open', async (t) => {
  const { getFriendPreview, changeFriendPreview } =
    await import('../src/data/friend-challenge-preview.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const send = { kind: 'invite', id: 'invite-1', friendId: 'ada' };
  const pending = await changeFriendPreview(db, 'student', send);
  assert.equal(pending.status, 'pending');
  assert.equal(pending.friend.name, 'Ada O.');
  await assert.rejects(
    changeFriendPreview(db, 'student', { kind: 'start', id: send.id }),
    /Accept the sample invite/,
  );
  assert.deepEqual(await getFriendPreview(db, 'student'), pending);
  assert.equal(await getFriendPreview(db, 'guest'), null);
  assert.equal(await getWeeklyPreview(db, 'student'), null);
  const accepted = await changeFriendPreview(db, 'student', {
    kind: 'accept',
    id: send.id,
  });
  assert.equal(accepted.status, 'ready');
  const started = await changeFriendPreview(db, 'student', {
    kind: 'start',
    id: send.id,
  });
  assert.equal(started.status, 'playing');
  assert.equal(started.index, 0);
  assert.equal('answerIndex' in started.question, false);
  assert.equal('steps' in started.question, false);
});

test('answers resume in order and the result compares the actual score with the sample friend', async (t) => {
  const { getFriendPreview, changeFriendPreview } =
    await import('../src/data/friend-challenge-preview.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const id = 'invite-1';
  const change = (action) =>
    changeFriendPreview(db, 'guest', { id, ...action });
  await change({ kind: 'invite', friendId: 'ada' });
  await change({ kind: 'accept' });
  await change({ kind: 'start' });
  const firstAnswer = { kind: 'answer', index: 0, option: 0 }; // 12 cm
  const next = await change(firstAnswer);
  assert.equal(next.index, 1);
  assert.deepEqual(await getFriendPreview(db, 'guest'), next);
  assert.deepEqual(await change(firstAnswer), next);
  await assert.rejects(
    change({ kind: 'answer', index: 1, option: 8 }),
    /Invalid answer/,
  );
  await change({ kind: 'answer', index: 1, option: 3 }); // 14
  const result = await change({ kind: 'answer', index: 2, option: 0 }); // Incorrect
  assert.equal(result.status, 'completed');
  assert.deepEqual(
    [result.correctCount, result.friendCorrectCount, result.outcome],
    [2, 2, 'draw'],
  );
  assert.ok(result.questions.every((question) => question.steps.length > 0));
  assert.deepEqual(await change(firstAnswer), result);
  assert.deepEqual(await getFriendPreview(db, 'guest'), result);
  const nextInvite = await changeFriendPreview(db, 'guest', {
    kind: 'invite',
    id: 'invite-2',
    friendId: 'tunde',
  });
  assert.equal(nextInvite.status, 'pending');
  await assert.rejects(change({ kind: 'accept' }), /invite has changed/);
  assert.deepEqual(await getFriendPreview(db, 'guest'), nextInvite);
});
