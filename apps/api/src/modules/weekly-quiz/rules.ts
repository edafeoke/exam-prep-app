import type { WeeklyQuizSolution } from '@exam-prep/shared-types';

/**
 * Extra time after the deadline in which a submission still counts with the
 * answers it carries, so a slow connection doesn't cost a student their work.
 * Later submissions are scored on the answers already saved.
 */
export const submitGraceMs = 2 * 60 * 1000;

/** A student's own clock: the quiz length, cut short by the quiz closing. */
export function attemptDeadline(
  startedAt: Date,
  durationMinutes: number,
  quizEndAt: Date,
) {
  return new Date(
    Math.min(
      startedAt.getTime() + durationMinutes * 60_000,
      quizEndAt.getTime(),
    ),
  );
}

/** Answers padded or cut to the quiz length, with anything invalid as null. */
export function normalizeAnswers(
  answers: unknown,
  questions: readonly WeeklyQuizSolution[],
): (number | null)[] {
  const list = Array.isArray(answers) ? answers : [];
  return questions.map((question, index) => {
    const answer: unknown = list[index];
    return typeof answer === 'number' &&
      Number.isInteger(answer) &&
      answer >= 0 &&
      answer < question.options.length
      ? answer
      : null;
  });
}

export function scoreAnswers(
  questions: readonly WeeklyQuizSolution[],
  answers: readonly (number | null)[],
) {
  return questions.reduce(
    (total, question, index) =>
      total + Number(answers[index] === question.answerIndex),
    0,
  );
}

/** One more than the number of finished students who scored higher. */
export const rankFor = (score: number, scores: readonly number[]) =>
  scores.filter((other) => other > score).length + 1;

/** Reads frozen quiz questions back, skipping anything malformed. */
export function readQuestions(value: unknown): WeeklyQuizSolution[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is WeeklyQuizSolution =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as WeeklyQuizSolution).prompt === 'string' &&
      Array.isArray((item as WeeklyQuizSolution).options) &&
      typeof (item as WeeklyQuizSolution).answerIndex === 'number' &&
      Array.isArray((item as WeeklyQuizSolution).steps),
  );
}
