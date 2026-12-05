import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seniorWaecMathSets } from '../src/data/senior-waec-math.ts';
import { seniorWaecMock } from '../src/data/senior-waec-mock.ts';

test('suggested follow-ups show the saved steps and correct answer for the current question', async () => {
  const { createTutorPreview } = await import('../src/data/answer-review.ts');
  const practice = seniorWaecMathSets[0].questions[0];
  const mock = seniorWaecMock.questions[0];

  assert.deepEqual(createTutorPreview(practice, { kind: 'start' }), {
    question: 'How do I start?',
    kind: 'saved-step',
    step: 'Add 9 to both sides to get 4x = 28.',
    stepNumber: 1,
  });
  assert.deepEqual(createTutorPreview(mock, { kind: 'reason' }), {
    question: 'Why is this the correct answer?',
    kind: 'saved-reason',
    answer: '6',
    step: 'Divide both sides by 2 to get x = 6.',
    stepNumber: 3,
  });
});

test('a custom question previews a trimmed local draft and leaves an empty entry undisplayed', async () => {
  const { createTutorPreview } = await import('../src/data/answer-review.ts');
  const question = seniorWaecMathSets[0].questions[0];

  assert.deepEqual(
    createTutorPreview(question, {
      kind: 'custom',
      text: '  Is there another way to solve it?  ',
    }),
    {
      question: 'Is there another way to solve it?',
      kind: 'draft',
    },
  );
  assert.equal(
    createTutorPreview(question, { kind: 'custom', text: '\t \n' }),
    null,
  );
});
