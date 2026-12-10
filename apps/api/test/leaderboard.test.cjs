const assert = require('node:assert/strict');
const { test } = require('node:test');

const rules = () => require('../dist/modules/leaderboard/rules.js');
const v = () => require('@exam-prep/validation');

test('a student without a chosen name shows as Student and a code', () => {
  const { shownName } = rules();
  assert.equal(
    shownName('3fa2c1d0-0000-4000-8000-000000000000', null),
    'Student 3FA2',
  );
  assert.equal(
    shownName('3fa2c1d0-0000-4000-8000-000000000000', 'Ada O.'),
    'Ada O.',
  );
});

test('public names are short and plain', () => {
  const ok = (name) => v().publicNameSchema.safeParse(name).success;
  assert.equal(ok('Ada O.'), true);
  assert.equal(ok('Chukwuemeka_2009'), true);
  assert.equal(ok(' Zainab '), true);
  for (const bad of ['x', 'Ada  O', '_Ada', 'a'.repeat(21), 'Ada😀', 'Ada..'])
    assert.equal(ok(bad), false, bad);
  assert.equal(v().leaderboardSettingsSchema.safeParse({}).success, false);
  assert.equal(
    v().leaderboardSettingsSchema.safeParse({ publicName: null }).success,
    true,
  );
});

const user = (id, extra = {}) => ({
  id,
  email: `${id}@example.test`,
  profile: {
    nickname: `Real ${id}`,
    publicName: null,
    leaderboardOptIn: true,
    ...extra,
  },
});

function service(challengeRows, quizRows, profile) {
  const {
    LeaderboardsService,
  } = require('../dist/modules/leaderboards.module.js');
  return new LeaderboardsService({
    challengeParticipant: { findMany: async () => challengeRows },
    quizAttempt: { findMany: async () => quizRows },
    userProfile: { findUnique: async () => profile },
  });
}

test('the public list hides students who left but keeps their place', async () => {
  const hidden = user('bbbbbbbb-0000-4000-8000-000000000000', {
    leaderboardOptIn: false,
  });
  const named = user('cccccccc-0000-4000-8000-000000000000', {
    publicName: 'Ada O.',
  });
  const plain = user('aaaaaaaa-0000-4000-8000-000000000000');
  const board = await service(
    [
      { score: 5, user: hidden },
      { score: 3, user: named },
      { score: 0, user: plain },
    ],
    [{ score: 4, user: named }],
  ).board('senior-waec', 'all');
  assert.equal(board.players, 3);
  assert.deepEqual(board.entries, [{ rank: 1, name: 'Ada O.', points: 7 }]);
});

test('your own place counts even when you left the public list', async () => {
  const me = user('dddddddd-0000-4000-8000-000000000000', {
    leaderboardOptIn: false,
  });
  const other = user('eeeeeeee-0000-4000-8000-000000000000');
  const mine = await service(
    [
      { score: 2, user: me },
      { score: 6, user: other },
    ],
    [],
    { publicName: null, leaderboardOptIn: false },
  ).me(me.id, 'senior-waec', 'week');
  assert.deepEqual(mine, {
    optedIn: false,
    publicName: null,
    shownName: 'Student DDDD',
    rank: 2,
    players: 2,
    points: 2,
  });
});

test('public names refuse rude and staff-like words but not ordinary names', () => {
  const { publicNameSchema } = require('@exam-prep/validation');
  const ok = (name) => publicNameSchema.safeParse(name).success;
  for (const name of ['Maths Star', 'Dickson', 'Cassandra', 'Mumuni', 'Shegun', 'Ada O.'])
    assert.equal(ok(name), true, name);
  for (const name of ['F.U.C.K', 'sh1t lord', 'Big Dick', 'Admin', 'ExamNoble Team', 'Mumu Boy'])
    assert.equal(ok(name), false, name);
});
