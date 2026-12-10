const assert = require('node:assert/strict');
const { test } = require('node:test');

const rules = () => require('../dist/modules/weekly-quiz/rules.js');
const v = () => require('@exam-prep/validation');

const questions = [
  {
    prompt: 'One',
    options: ['a', 'b', 'c', 'd'],
    answerIndex: 1,
    steps: ['s'],
  },
  {
    prompt: 'Two',
    options: ['a', 'b', 'c', 'd'],
    answerIndex: 3,
    steps: ['s'],
  },
  { prompt: 'Three', options: ['a', 'b'], answerIndex: 0, steps: ['s'] },
];

test('a student’s time is the quiz length, cut short when the quiz closes', () => {
  const { attemptDeadline } = rules();
  const start = new Date('2027-03-14T09:00:00Z');
  assert.equal(
    attemptDeadline(start, 20, new Date('2027-03-14T21:00:00Z')).toISOString(),
    '2027-03-14T09:20:00.000Z',
  );
  assert.equal(
    attemptDeadline(start, 20, new Date('2027-03-14T09:05:00Z')).toISOString(),
    '2027-03-14T09:05:00.000Z',
  );
});

test('answers are fitted to the quiz and invalid ones become blanks', () => {
  const { normalizeAnswers } = rules();
  assert.deepEqual(normalizeAnswers([1, 7, 1, 2], questions), [1, null, 1]);
  assert.deepEqual(normalizeAnswers('nope', questions), [null, null, null]);
  assert.deepEqual(normalizeAnswers([0.5, -1, null], questions), [
    null,
    null,
    null,
  ]);
});

test('scoring counts correct answers only', () => {
  const { scoreAnswers } = rules();
  assert.equal(scoreAnswers(questions, [1, 3, 0]), 3);
  assert.equal(scoreAnswers(questions, [1, null, 1]), 1);
});

test('equal scores share a place', () => {
  const { rankFor } = rules();
  const scores = [9, 7, 7, 4];
  assert.equal(rankFor(9, scores), 1);
  assert.equal(rankFor(7, scores), 2);
  assert.equal(rankFor(4, scores), 4);
});

test('stored questions that are malformed are skipped', () => {
  const { readQuestions } = rules();
  assert.equal(readQuestions(questions).length, 3);
  assert.deepEqual(readQuestions(null), []);
  assert.equal(readQuestions([{ prompt: 'x' }, questions[0]]).length, 1);
});

test('scheduling needs questions and a sensible time limit', () => {
  const ids = Array.from(
    { length: 5 },
    (_, i) => `00000000-0000-4000-8000-00000000000${i}`,
  );
  const base = {
    exam: 'senior-waec',
    startAt: '2027-03-14T05:00:00.000Z',
    endAt: '2027-03-14T21:00:00.000Z',
    durationMinutes: 20,
    questionIds: ids,
  };
  assert.equal(v().weeklyQuizCreateSchema.safeParse(base).success, true);
  for (const change of [
    { questionIds: ids.slice(0, 4) },
    { questionIds: [...ids.slice(0, 4), ids[0]] },
    { durationMinutes: 4 },
    { durationMinutes: 61 },
  ])
    assert.equal(
      v().weeklyQuizCreateSchema.safeParse({ ...base, ...change }).success,
      false,
      JSON.stringify(change),
    );
});

test('the last closed quiz with questions is offered after it ends', async () => {
  const {
    WeeklyQuizService,
  } = require('../dist/modules/weekly-quiz.module.js');
  const now = new Date('2027-03-15T12:00:00Z');
  let query;
  const row = (id, endAt, list) => ({
    id,
    startAt: new Date('2027-03-14T05:00:00Z'),
    endAt: new Date(endAt),
    durationMinutes: 20,
    questions: list,
    exam: { slug: 'senior-waec' },
  });
  const service = new WeeklyQuizService({
    weeklyQuiz: {
      findMany: async (args) => {
        query = args;
        return [
          row('empty', '2027-03-15T10:00:00Z', []),
          row('last', '2027-03-14T21:00:00Z', questions),
        ];
      },
    },
  });
  const quiz = await service.previous('senior-waec', now);
  assert.deepEqual(query.where.endAt, { lte: now });
  assert.deepEqual(query.orderBy, { endAt: 'desc' });
  assert.equal(quiz.id, 'last');
  assert.equal(quiz.live, false);
  assert.equal(quiz.questionCount, 3);
});

test('past results list each closed quiz with your score and place', async () => {
  const {
    WeeklyQuizService,
  } = require('../dist/modules/weekly-quiz.module.js');
  const now = new Date('2027-03-22T12:00:00Z');
  const quiz = (id, endAt) => ({
    id,
    startAt: new Date('2027-03-01T05:00:00Z'),
    endAt: new Date(endAt),
    durationMinutes: 20,
    questions,
    exam: { slug: 'senior-waec' },
  });
  const attempt = (id, score, status = 'SUBMITTED') => ({
    id,
    status,
    score,
    answers: [null, null, null],
    deadline: new Date('2027-03-01T05:20:00Z'),
    submittedAt: new Date('2027-03-01T05:10:00Z'),
    createdAt: new Date('2027-03-01T05:00:00Z'),
  });
  let query;
  const service = new WeeklyQuizService({
    quizAttempt: {
      findMany: async (args) => {
        if (args.where.userId) {
          query = args;
          return [
            { ...attempt('a2', 1), quiz: quiz('q2', '2027-03-21T21:00:00Z') },
            { ...attempt('a1', 3), quiz: quiz('q1', '2027-03-14T21:00:00Z') },
          ];
        }
        return [
          { quizId: 'q2', score: 1 },
          { quizId: 'q2', score: 2 },
          { quizId: 'q1', score: 3 },
        ];
      },
    },
  });
  const results = await service.history('student', 'senior-waec', now);
  assert.deepEqual(query.where.quiz.endAt, { lte: now });
  assert.deepEqual(results, [
    { quizId: 'q2', endAt: '2027-03-21T21:00:00.000Z', questionCount: 3, correctCount: 1, rank: 2, players: 2 },
    { quizId: 'q1', endAt: '2027-03-14T21:00:00.000Z', questionCount: 3, correctCount: 3, rank: 1, players: 1 },
  ]);
});
