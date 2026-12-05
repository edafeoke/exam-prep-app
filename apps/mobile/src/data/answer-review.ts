import type { MockSolution } from './senior-waec-mock.ts';

export const tutorFollowUps = {
  start: 'How do I start?',
  reason: 'Why is this the correct answer?',
} as const;

export type TutorRequest =
  { kind: keyof typeof tutorFollowUps } | { kind: 'custom'; text: string };

export function createTutorPreview(
  question: MockSolution,
  request: TutorRequest,
) {
  if (request.kind === 'custom') {
    const draft = request.text.trim();
    return draft ? ({ kind: 'draft', question: draft } as const) : null;
  }

  const questionText = tutorFollowUps[request.kind];
  if (request.kind === 'start') {
    return {
      kind: 'saved-step',
      question: questionText,
      step: question.steps[0],
      stepNumber: 1,
    } as const;
  }

  return {
    kind: 'saved-reason',
    question: questionText,
    answer: question.options[question.answerIndex],
    step: question.steps.at(-1),
    stepNumber: question.steps.length,
  } as const;
}

export type TutorPreview = NonNullable<ReturnType<typeof createTutorPreview>>;
