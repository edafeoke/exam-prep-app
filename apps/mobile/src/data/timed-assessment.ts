import type { MockQuestion, MockSolution } from './senior-waec-mock.ts';

interface TimedAttemptBase {
  id: string;
  deadline: number;
  answers: readonly (number | null)[];
}

export interface ActiveTimedAttempt extends TimedAttemptBase {
  status: 'in-progress';
  questions: readonly MockQuestion[];
}

export interface TimedResult extends TimedAttemptBase {
  status: 'submitted' | 'expired';
  questions: readonly MockSolution[];
  submittedAt: number;
  correctCount: number;
}

export type TimedAttempt = ActiveTimedAttempt | TimedResult;

export function countCorrectAnswers(
  questions: readonly MockSolution[],
  answers: readonly (number | null)[],
) {
  return questions.reduce(
    (total, question, index) =>
      total + Number(question.answerIndex === answers[index]),
    0,
  );
}
