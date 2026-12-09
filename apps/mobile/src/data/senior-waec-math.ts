import type { ExamSlug } from '@exam-prep/shared-types';

export interface PracticeQuestion {
  prompt: string;
  options: readonly string[];
  answerIndex: number;
  steps: readonly string[];
  feedback: Readonly<Partial<Record<number, string>>>;
}

export interface BundledPracticeSet {
  id: string;
  exam: ExamSlug;
  subject: string;
  topic: string;
  description: string;
  questions: readonly PracticeQuestion[];
}

// Set IDs include the content version so saved attempts keep their original questions.
export const seniorWaecMathSets: readonly BundledPracticeSet[] = [
  {
    id: 'senior-waec-mathematics-algebra-v1',
    exam: 'senior-waec',
    subject: 'General Mathematics',
    topic: 'Algebra',
    description: 'Equations, expressions and factorisation',
    questions: [
      {
        prompt: 'Solve for x: 4x − 9 = 19.',
        options: ['2.5', '5', '7', '28'],
        answerIndex: 2,
        steps: [
          'Add 9 to both sides to get 4x = 28.',
          'Divide both sides by 4. Therefore x = 7.',
          'Check by substituting 7: 4 × 7 − 9 = 19.',
        ],
        feedback: {
          0: 'Add 9 to undo the subtraction of 9.',
          1: 'Add 9 before dividing, and keep both sides equal.',
          3: '28 is the value of 4x. Divide it by 4 to find x.',
        },
      },
      {
        prompt: 'Simplify 3(2x − 5) − (x + 4).',
        options: ['5x − 19', '5x − 11', '7x − 19', '5x − 9'],
        answerIndex: 0,
        steps: [
          'Distribute 3 over the first brackets to get 6x − 15.',
          'Subtract both terms in the second brackets: −(x + 4) = −x − 4.',
          'Combine like terms. 6x − x = 5x, and −15 − 4 = −19.',
        ],
        feedback: {
          1: 'The minus sign before the second brackets also changes +4 to −4.',
          2: 'Subtract x from 6x.',
          3: 'Multiply both terms in the first brackets by 3, including −5.',
        },
      },
      {
        prompt: 'Factorise x² − 3x − 28.',
        options: [
          '(x + 7)(x − 4)',
          '(x − 7)(x + 4)',
          '(x − 7)(x − 4)',
          '(x + 14)(x − 2)',
        ],
        answerIndex: 1,
        steps: [
          'Find two numbers whose product is −28 and whose sum is −3.',
          'The numbers are −7 and +4, so the factors are (x − 7) and (x + 4).',
          'Expanding gives x² + 4x − 7x − 28 = x² − 3x − 28.',
        ],
        feedback: {
          0: 'These constants add to +3. The middle term must be −3x.',
          2: 'Two negative constants give a positive product. The product here is −28.',
          3: '14 and −2 multiply to −28, but they add to 12.',
        },
      },
      {
        prompt: 'If x + y = 11 and x − y = 3, find y.',
        options: ['7', '8', '4', '3'],
        answerIndex: 2,
        steps: [
          'Subtract the second equation from the first. The x terms cancel and y − (−y) = 2y.',
          'The right-hand side is 11 − 3 = 8, so 2y = 8.',
          'Divide by 2 to get y = 4.',
        ],
        feedback: {
          0: '7 is the value of x. The question asks for y.',
          1: '8 is the value of 2y. Divide it by 2.',
          3: '3 is the difference between x and y.',
        },
      },
      {
        prompt:
          'An exercise book costs ₦180 more than a pen. Two exercise books and three pens cost ₦1,110 altogether. How much does a pen cost?',
        options: ['₦90', '₦186', '₦330', '₦150'],
        answerIndex: 3,
        steps: [
          'If a pen costs p naira, one exercise book costs p + 180.',
          'The total is 2(p + 180) + 3p = 1,110, which simplifies to 5p + 360 = 1,110.',
          'Subtract 360 and divide by 5. This gives p = 750 ÷ 5 = ₦150.',
        ],
        feedback: {
          0: 'Use the full cost equation to find the pen price. The ₦180 is the difference between the two prices.',
          1: 'Subtract the ₦180 difference for each of the two books before dividing by 5.',
          2: '₦330 is the cost of one exercise book.',
        },
      },
    ],
  },
  {
    id: 'senior-waec-mathematics-numeration-v1',
    exam: 'senior-waec',
    subject: 'General Mathematics',
    topic: 'Numbers and numeration',
    description: 'Fractions, ratios, percentages and interest',
    questions: [
      {
        prompt: 'Evaluate 5/6 − 3/8, giving your answer as a fraction.',
        options: ['1/12', '11/24', '2/7', '19/24'],
        answerIndex: 1,
        steps: [
          'The lowest common denominator of 6 and 8 is 24.',
          'Rewrite 5/6 as 20/24 and 3/8 as 9/24.',
          'Subtract the numerators and keep the denominator: (20 − 9)/24 = 11/24.',
        ],
        feedback: {
          0: 'Convert both numerators when changing the denominator to 24.',
          2: 'Write equivalent fractions with the same denominator before subtracting.',
          3: 'The second fraction is 9/24. Subtract 9 from 20.',
        },
      },
      {
        prompt:
          '₦18,900 is shared between two students in the ratio 2:5. What is the smaller share?',
        options: ['₦3,780', '₦7,560', '₦13,500', '₦5,400'],
        answerIndex: 3,
        steps: [
          'The total is divided into 2 + 5 = 7 equal parts.',
          'One part is ₦18,900 ÷ 7 = ₦2,700.',
          'The smaller share is 2 parts, so it is 2 × ₦2,700 = ₦5,400.',
        ],
        feedback: {
          0: 'Divide by the total number of parts, 7, to find the value of one part.',
          1: 'The smaller share is 2/7 of the whole.',
          2: '₦13,500 is the larger share, which contains 5 parts.',
        },
      },
      {
        prompt:
          'A bag marked ₦12,500 is sold at a 12% discount. What is its selling price?',
        options: ['₦11,000', '₦1,500', '₦14,000', '₦12,488'],
        answerIndex: 0,
        steps: [
          'Find the discount: 12 ÷ 100 × ₦12,500 = ₦1,500.',
          'A discount reduces the marked price.',
          'Subtract the discount: ₦12,500 − ₦1,500 = ₦11,000.',
        ],
        feedback: {
          1: '₦1,500 is the discount amount. Subtract it from the marked price.',
          2: 'Subtract the discount from the original price.',
          3: '12% means 12 out of every 100. Calculate its value in naira first.',
        },
      },
      {
        prompt: 'Write 0.000384 in standard form.',
        options: ['3.84 × 10⁴', '3.84 × 10⁻³', '3.84 × 10⁻⁴', '0.384 × 10⁻³'],
        answerIndex: 2,
        steps: [
          'The first number in standard form must be at least 1 and less than 10. Use 3.84.',
          'To turn 3.84 into 0.000384, move the decimal point four places to the left.',
          'This is division by 10⁴, giving 3.84 × 10⁻⁴.',
        ],
        feedback: {
          0: 'A positive exponent makes 3.84 larger. This number is smaller than 1.',
          1: 'Three places to the left gives 0.00384. Move four places.',
          3: 'This has the right value, but 0.384 is below 1, so it is outside standard form.',
        },
      },
      {
        prompt:
          'Find the simple interest on ₦45,000 at 8% per annum for 18 months.',
        options: ['₦3,600', '₦5,400', '₦6,480', '₦50,400'],
        answerIndex: 1,
        steps: [
          'The rate is per year, so convert 18 months to 18 ÷ 12 = 1.5 years.',
          'Simple interest is principal × yearly rate × time in years.',
          'Calculate ₦45,000 × 0.08 × 1.5 = ₦5,400.',
        ],
        feedback: {
          0: '₦3,600 is the interest for one year. Multiply by 1.5 for 18 months.',
          2: '18 months equals 1.5 years. Use 1.5 in the simple interest formula.',
          3: '₦50,400 includes the principal. The question asks for the interest alone.',
        },
      },
    ],
  },
];
