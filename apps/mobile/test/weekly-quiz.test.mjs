import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ordinalOf,
  placeLabel,
  toTimedAttempt,
  windowLabel,
  closedLabel,
  pastLabel,
  withAnswer,
} from '../src/data/weekly-quiz.ts';

const running = {
  quizId: 'q1',
  status: 'in-progress',
  deadline: '2027-03-14T09:20:00.000Z',
  answers: [null, 2],
  questions: [
    { prompt: 'One', options: ['a', 'b', 'c'] },
    { prompt: 'Two', options: ['a', 'b', 'c'] },
  ],
};
const finished = {
  ...running,
  status: 'submitted',
  submittedAt: '2027-03-14T09:10:00.000Z',
  questions: running.questions.map((question) => ({
    ...question,
    answerIndex: 2,
    steps: ['Because.'],
  })),
  correctCount: 1,
  rank: 3,
  players: 40,
  quizLive: true,
};

test('a running attempt keeps its answers and hides nothing extra', () => {
  const timed = toTimedAttempt(running);
  assert.equal(timed.status, 'in-progress');
  assert.equal(timed.deadline, Date.parse(running.deadline));
  assert.deepEqual(timed.answers, [null, 2]);
});

test('a finished attempt carries the score and time', () => {
  const timed = toTimedAttempt(finished);
  assert.equal(timed.status, 'submitted');
  assert.equal(timed.correctCount, 1);
  assert.equal(timed.submittedAt, Date.parse(finished.submittedAt));
});

test('ticking an answer changes only that question', () => {
  const next = withAnswer(running, 0, 1);
  assert.deepEqual(next.answers, [1, 2]);
  assert.deepEqual(running.answers, [null, 2]);
  assert.equal(withAnswer(finished, 0, 1), finished);
});

test('places read naturally', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(ordinalOf), [
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '12th',
    '13th',
    '21st',
    '22nd',
    '101st',
    '111th',
  ]);
  assert.equal(placeLabel(finished), '3rd of 40 students so far');
  assert.equal(
    placeLabel({ ...finished, quizLive: false, rank: 1, players: 1 }),
    '1st of 1 student',
  );
});

test('the schedule says when the quiz opens, then when it closes', () => {
  const quiz = {
    id: 'q1',
    exam: 'senior-waec',
    startAt: '2027-03-14T05:00:00.000Z',
    endAt: '2027-03-14T21:00:00.000Z',
    live: false,
    questionCount: 10,
    durationMinutes: 20,
  };
  assert.match(windowLabel(quiz, 'Africa/Lagos'), /^Opens Sun,? 14 Mar.*6:00/);
  assert.match(
    windowLabel({ ...quiz, live: true }, 'Africa/Lagos'),
    /^Closes Sun,? 14 Mar.*10:00/,
  );
});

test('a closed quiz says when it closed', () => {
  assert.match(
    closedLabel(
      {
        id: 'q1',
        exam: 'senior-waec',
        startAt: '2027-03-14T05:00:00.000Z',
        endAt: '2027-03-14T21:00:00.000Z',
        live: false,
        questionCount: 10,
        durationMinutes: 20,
      },
      'Africa/Lagos',
    ),
    /^Closed Sun,? 14 Mar.*10:00/,
  );
});

test('a past quiz row shows the score and final place', () => {
  const result = { quizId: 'q', endAt: '2027-03-14T21:00:00Z', questionCount: 10, correctCount: 7, rank: 2, players: 14 };
  assert.equal(pastLabel(result), '7/10 · 2nd of 14 students');
  assert.equal(pastLabel({ ...result, rank: 1, players: 1 }), '7/10 · 1st of 1 student');
});
