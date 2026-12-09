import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMine, placeText, pointsLabel } from '../src/data/leaderboard.ts';

const me = {
  optedIn: true,
  publicName: 'Ada O.',
  shownName: 'Ada O.',
  rank: 3,
  players: 12,
  points: 7,
};

test('your place reads as a sentence', () => {
  assert.equal(placeText(me, 'week'), '3rd of 12 students · 7 pts');
  assert.equal(
    placeText({ ...me, rank: 1, players: 1, points: 1 }, 'all'),
    '1st of 1 student · 1 pt',
  );
  assert.equal(
    placeText({ ...me, rank: null }, 'week'),
    'No points yet this week',
  );
  assert.equal(placeText({ ...me, rank: null }, 'all'), 'No points yet');
  assert.equal(pointsLabel(0), '0 pts');
});

test('only your own visible row is marked as you', () => {
  const row = { rank: 3, name: 'Ada O.', points: 7 };
  assert.equal(isMine(row, me), true);
  assert.equal(isMine({ ...row, rank: 4 }, me), false);
  assert.equal(isMine(row, { ...me, optedIn: false }), false);
  assert.equal(isMine(row, null), false);
});
