import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  challengeInviteMessage,
  challengeInviteUrl,
  challengeOutcome,
  challengeQuestions,
  defaultChallengeSet,
  normalizeInviteCode,
  pickChallengeQuestions,
  playerLabels,
  readChallengeAnswers,
  saveChallengeAnswer,
} from '../src/data/friend-challenge.ts';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import { createDatabase } from './sqlite-fixture.mjs';

const player = (fields) => ({
  name: 'Student',
  score: null,
  finished: false,
  you: false,
  creator: false,
  ...fields,
});

test('a challenge picks distinct questions every player has offline', () => {
  for (let run = 0; run < 50; run += 1) {
    const questionIndices = pickChallengeQuestions();
    assert.equal(questionIndices.length, 5);
    assert.equal(new Set(questionIndices).size, 5);
    const questions = challengeQuestions({
      questionSet: defaultChallengeSet,
      questionIndices,
    });
    assert.equal(questions?.length, 5);
  }
  assert.equal(
    challengeQuestions({ questionSet: 'future-pack', questionIndices: [0] }),
    null,
    'an unknown pack asks for an app update instead of crashing',
  );
  assert.equal(
    challengeQuestions({
      questionSet: defaultChallengeSet,
      questionIndices: [0, 999],
    }),
    null,
  );
});

test('invite codes are read the way friends type them', () => {
  assert.equal(normalizeInviteCode('u4rf zzja'), 'U4RF-ZZJA');
  assert.equal(normalizeInviteCode(' U4RF-ZZJA '), 'U4RF-ZZJA');
  assert.equal(normalizeInviteCode('U4RF-ZZJO'), null, 'O is never used');
  assert.equal(normalizeInviteCode('U4RF'), null);
});

test('the invite message carries the code and a link when there is a website', () => {
  const link = challengeInviteUrl('https://example.test', 'U4RF-ZZJA');
  assert.equal(link, 'https://example.test/join?challenge=U4RF-ZZJA');
  assert.equal(challengeInviteUrl(undefined, 'U4RF-ZZJA'), null);
  const message = challengeInviteMessage({
    appName: 'Exam Noble',
    code: 'U4RF-ZZJA',
    link,
  });
  assert.match(message, /U4RF-ZZJA/);
  assert.match(message, /example\.test\/join/);
});

test('players are told apart without public names', () => {
  assert.deepEqual(
    playerLabels([player({ you: true }), player({ creator: true })]),
    ['You', 'Your friend'],
  );
  assert.deepEqual(
    playerLabels([player({ creator: true }), player({ you: true }), player()]),
    ['Friend 1', 'You', 'Friend 2'],
  );
});

test('the outcome compares your score with the best friend’s score', () => {
  const you = (score) => player({ you: true, score, finished: true });
  const friend = (score) => player({ score, finished: score !== null });
  assert.equal(challengeOutcome([you(4), friend(3)]), 'win');
  assert.equal(challengeOutcome([you(3), friend(3)]), 'draw');
  assert.equal(challengeOutcome([you(3), friend(2), friend(5)]), 'loss');
  assert.equal(challengeOutcome([you(3), friend(null)]), null);
  assert.equal(challengeOutcome([you(null), friend(3)]), null);
});

test('answers are saved in order so a player can leave and carry on', async (t) => {
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  assert.deepEqual(await readChallengeAnswers(db, 'student', 'c1'), []);
  await saveChallengeAnswer(db, 'student', 'c1', 0, 2);
  await saveChallengeAnswer(db, 'student', 'c1', 0, 3);
  await saveChallengeAnswer(db, 'student', 'c1', 2, 1);
  assert.deepEqual(
    await saveChallengeAnswer(db, 'student', 'c1', 1, 0),
    [2, 0],
    'a repeat keeps the first answer and skipping ahead is ignored',
  );
  assert.deepEqual(await readChallengeAnswers(db, 'other', 'c1'), []);
});
