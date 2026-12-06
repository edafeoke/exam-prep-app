const assert = require('node:assert/strict');
const { test } = require('node:test');

const now = new Date('2027-01-10T08:00:00Z');
const later = new Date('2027-01-12T08:00:00Z');
const earlier = new Date('2027-01-09T08:00:00Z');

test('a challenge waits for a friend, then plays until everyone finishes', () => {
  const { challengeState } = require('../dist/modules/challenges/rules.js');
  assert.equal(challengeState(later, [{ finishedAt: null }], now), 'waiting');
  assert.equal(
    challengeState(later, [{ finishedAt: now }], now),
    'waiting',
    'the creator playing alone is not a finished challenge',
  );
  assert.equal(
    challengeState(later, [{ finishedAt: now }, { finishedAt: null }], now),
    'playing',
  );
  assert.equal(
    challengeState(later, [{ finishedAt: now }, { finishedAt: now }], now),
    'finished',
  );
});

test('a challenge expires unless everyone finished in time', () => {
  const { challengeState } = require('../dist/modules/challenges/rules.js');
  assert.equal(challengeState(earlier, [{ finishedAt: null }], now), 'expired');
  assert.equal(
    challengeState(earlier, [{ finishedAt: now }, { finishedAt: null }], now),
    'expired',
  );
  assert.equal(
    challengeState(earlier, [{ finishedAt: now }, { finishedAt: now }], now),
    'finished',
    'a finished result stays visible after the deadline',
  );
});

test('scores are whole correct answers within the question set', () => {
  const { isValidScore } = require('../dist/modules/challenges/rules.js');
  assert.equal(isValidScore(0, 5), true);
  assert.equal(isValidScore(5, 5), true);
  assert.equal(isValidScore(6, 5), false);
  assert.equal(isValidScore(-1, 5), false);
  assert.equal(isValidScore(2.5, 5), false);
});
