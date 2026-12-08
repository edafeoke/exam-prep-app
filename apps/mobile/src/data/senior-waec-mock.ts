import type { ExamSlug } from '@exam-prep/shared-types';

export interface MockQuestion {
  prompt: string;
  options: readonly string[];
}

export interface MockSolution extends MockQuestion {
  answerIndex: number;
  steps: readonly string[];
}

export interface BundledMock {
  id: string;
  exam: ExamSlug;
  subject: string;
  durationMinutes: number;
  questions: readonly MockSolution[];
}

export const seniorWaecMock: BundledMock = {
  id: 'senior-waec-mathematics-short-mock-v1',
  exam: 'senior-waec',
  subject: 'General Mathematics',
  durationMinutes: 12,
  questions: [
    {
      prompt: 'Solve 3(2x − 1) = 4x + 9.',
      options: ['3', '4', '6', '12'],
      answerIndex: 2,
      steps: [
        'Expand the left side to get 6x − 3 = 4x + 9.',
        'Subtract 4x from both sides and add 3 to both sides. This gives 2x = 12.',
        'Divide both sides by 2 to get x = 6.',
      ],
    },
    {
      prompt: 'Find the 9th term of the arithmetic sequence 4, 9, 14, 19, …',
      options: ['39', '44', '45', '49'],
      answerIndex: 1,
      steps: [
        'Each new term adds 5. The common difference is 5.',
        'Move eight places from the 1st term to the 9th term.',
        'Add eight lots of 5 to the first term: 4 + 8 × 5 = 44.',
      ],
    },
    {
      prompt:
        'A bag marked ₦18,000 is reduced by 15%. At checkout, a further 5% is taken off the reduced price. What is the final price?',
      options: ['₦14,400', '₦15,300', '₦17,100', '₦14,535'],
      answerIndex: 3,
      steps: [
        'After the first discount, the price is 85% of ₦18,000, which is ₦15,300.',
        'The second discount is 5% of ₦15,300, which is ₦765.',
        'Subtract ₦765 from ₦15,300 to get ₦14,535.',
      ],
    },
    {
      prompt:
        'A right-angled triangle has a hypotenuse of 13 cm and a shorter side of 5 cm. Find the length of the other shorter side.',
      options: ['12 cm', '8 cm', '10 cm', '18 cm'],
      answerIndex: 0,
      steps: [
        'Let the unknown length be x. Pythagoras’s theorem gives x² + 5² = 13².',
        'Subtract 25 from 169 to get x² = 144.',
        'A length is positive, so x = √144 = 12 cm.',
      ],
    },
    {
      prompt: 'The mean of 8, 10, 15, 13 and x is 12. What is x?',
      options: ['12', '13', '15', '14'],
      answerIndex: 3,
      steps: [
        'Five numbers with a mean of 12 have a total of 5 × 12 = 60.',
        'The four known numbers add up to 8 + 10 + 15 + 13 = 46.',
        'Subtract 46 from 60 to find x = 14.',
      ],
    },
    {
      prompt:
        'A bag contains 4 green, 3 blue and 2 yellow counters. Two counters are drawn at random without replacement. What is the probability both are blue?',
      options: ['1/9', '1/12', '1/6', '1/3'],
      answerIndex: 1,
      steps: [
        'There are 3 blue counters among the 9 counters, so the probability of drawing blue first is 3/9.',
        'After drawing a blue counter, 2 blue counters remain among 8. The probability of drawing blue again is 2/8.',
        'Multiply the probabilities to get (3/9) × (2/8) = 1/12.',
      ],
    },
    {
      prompt: 'Find the gradient of the line through (−2, 5) and (4, −7).',
      options: ['−2', '2', '−1/2', '12'],
      answerIndex: 0,
      steps: [
        'Find the change in y from the first point to the second: −7 − 5 = −12.',
        'Find the change in x in the same direction: 4 − (−2) = 6.',
        'Divide the change in y by the change in x to get −12 ÷ 6 = −2.',
      ],
    },
    {
      prompt:
        'A cylinder has a radius of 3 cm and a height of 7 cm. What is its volume in terms of π?',
      options: ['21π cm³', '42π cm³', '63π cm³', '147π cm³'],
      answerIndex: 2,
      steps: [
        'The area of the circular base is πr². Substituting 3 gives 9π cm².',
        'Multiply the base area by the height: 9π × 7 = 63π cm³.',
      ],
    },
  ],
};
