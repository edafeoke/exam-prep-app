const assert = require('node:assert/strict');
const { test } = require('node:test');

const rules = () => require('../dist/modules/admin/rules.js');

test('daily sign-ups fill empty days and end today', () => {
  const { dailySeries } = rules();
  const now = new Date('2027-03-10T15:00:00Z');
  const series = dailySeries(
    [
      new Date('2027-03-10T01:00:00Z'),
      new Date('2027-03-10T23:00:00Z'),
      new Date('2027-03-08T12:00:00Z'),
    ],
    3,
    now,
  );
  assert.deepEqual(series, [
    { day: '2027-03-08', count: 1 },
    { day: '2027-03-09', count: 0 },
    { day: '2027-03-10', count: 2 },
  ]);
});

test('revenue groups by month and currency, newest first', () => {
  const { monthlyRevenue } = rules();
  const rows = monthlyRevenue([
    {
      paidAt: new Date('2027-01-05T00:00:00Z'),
      amountMinor: 100_000,
      currency: 'NGN',
    },
    {
      paidAt: new Date('2027-02-01T00:00:00Z'),
      amountMinor: 250_000,
      currency: 'NGN',
    },
    {
      paidAt: new Date('2027-01-31T23:59:00Z'),
      amountMinor: 150_000,
      currency: 'NGN',
    },
  ]);
  assert.deepEqual(rows, [
    { month: '2027-02', currency: 'NGN', amountMinor: 250_000, payments: 1 },
    { month: '2027-01', currency: 'NGN', amountMinor: 250_000, payments: 2 },
  ]);
});

test('leaderboard ranks by points, then fewer games, and shares ties', () => {
  const { rankPlayers } = rules();
  const ranked = rankPlayers([
    { id: 'a', points: 10, played: 3 },
    { id: 'b', points: 12, played: 4 },
    { id: 'c', points: 10, played: 2 },
    { id: 'd', points: 10, played: 3 },
  ]);
  assert.deepEqual(
    ranked.map(({ id, rank }) => [id, rank]),
    [
      ['b', 1],
      ['c', 2],
      ['a', 3],
      ['d', 3],
    ],
  );
});

test('the leaderboard week starts on Monday in UTC', () => {
  const { weekStart } = rules();
  assert.equal(
    weekStart(new Date('2027-03-10T15:00:00Z')).toISOString(),
    '2027-03-08T00:00:00.000Z',
  );
  assert.equal(
    weekStart(new Date('2027-03-14T23:00:00Z')).toISOString(),
    '2027-03-08T00:00:00.000Z',
  );
  assert.equal(
    weekStart(new Date('2027-03-08T00:00:00Z')).toISOString(),
    '2027-03-08T00:00:00.000Z',
  );
});

test('quiz state and overlapping schedules', () => {
  const { quizState, overlaps } = rules();
  const startAt = new Date('2027-03-08T00:00:00Z');
  const endAt = new Date('2027-03-15T00:00:00Z');
  assert.equal(
    quizState(startAt, endAt, new Date('2027-03-07T00:00:00Z')),
    'upcoming',
  );
  assert.equal(quizState(startAt, endAt, startAt), 'live');
  assert.equal(quizState(startAt, endAt, endAt), 'ended');
  assert.equal(
    overlaps(
      { startAt, endAt },
      { startAt: endAt, endAt: new Date('2027-03-22T00:00:00Z') },
    ),
    false,
  );
  assert.equal(
    overlaps(
      { startAt, endAt },
      {
        startAt: new Date('2027-03-14T00:00:00Z'),
        endAt: new Date('2027-03-16T00:00:00Z'),
      },
    ),
    true,
  );
});

test('subject slugs and question-bank topic keys', () => {
  const { slugify, bankTopicSlug, isBankTopicSlug } = rules();
  assert.equal(
    slugify('  Basic Science & Technology '),
    'basic-science-technology',
  );
  assert.equal(slugify('!!!'), 'subject');
  assert.equal(bankTopicSlug('Algebra'), bankTopicSlug('algebra'));
  assert.ok(isBankTopicSlug(bankTopicSlug('Algebra')));
  assert.equal(isBankTopicSlug('number-bases'), false);
});

test('announcement audiences read plainly', () => {
  const { describeAudience } = rules();
  assert.equal(describeAudience({ kind: 'all' }), 'All students');
  assert.equal(
    describeAudience({ kind: 'exam', exam: 'junior-waec' }),
    'Junior WAEC students',
  );
  assert.equal(
    describeAudience({ kind: 'student', studentId: 'x' }, 'Ada'),
    'One student: Ada',
  );
});

test('admin inputs are checked', () => {
  const v = require('@exam-prep/validation');
  assert.equal(
    v.weeklyQuizCreateSchema.safeParse({
      exam: 'senior-waec',
      startAt: '2027-03-08T00:00:00Z',
      endAt: '2027-03-08T00:30:00Z',
    }).success,
    false,
    'shorter than an hour',
  );
  assert.equal(
    v.weeklyQuizCreateSchema.safeParse({
      exam: 'senior-waec',
      startAt: '2027-03-08T00:00:00Z',
      endAt: '2027-03-15T00:00:00Z',
      durationMinutes: 20,
      questionIds: Array.from(
        { length: 5 },
        (_, i) => `00000000-0000-4000-8000-00000000000${i}`,
      ),
    }).success,
    true,
  );
  assert.equal(
    v.announcementSchema.safeParse({
      title: 'Hi',
      body: 'Hello there',
      audience: { kind: 'all' },
    }).success,
    false,
  );
  assert.equal(
    v.announcementSchema.safeParse({
      title: 'New questions',
      body: 'Ten new algebra questions are ready.',
      audience: { kind: 'exam', exam: 'senior-waec' },
    }).success,
    true,
  );
  assert.equal(
    v.questionImportSchema.safeParse({ questions: [] }).success,
    false,
  );
});

test('repeated prompts are caught regardless of case and spacing', () => {
  const { promptKey } = require('../dist/modules/question-bank.service.js');
  assert.equal(
    promptKey('Solve  for x:\n 2x = 4'),
    promptKey('solve for X: 2x = 4'),
  );
});
