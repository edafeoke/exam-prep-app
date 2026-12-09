import type { BundledPracticeSet } from './senior-waec-math.ts';
import type { BundledMock } from './senior-waec-mock.ts';

// Original questions written for Exam Noble at Primary 6 level (National
// Common Entrance). Set IDs include the content version so saved attempts
// keep their original questions.
export const commonEntranceMathSets: readonly BundledPracticeSet[] = [
  {
    id: 'common-entrance-mathematics-numbers-v1',
    exam: 'common-entrance',
    subject: 'Mathematics',
    topic: 'Numbers and place value',
    description: 'Place value, factors, multiples and rounding',
    questions: [
      {
        prompt: 'What is the value of the digit 7 in 374,512?',
        options: ['7,000', '70,000', '700,000', '7'],
        answerIndex: 1,
        steps: [
          'Name the places from the right: 2 ones, 1 tens, 5 hundreds, 4 thousands, 7 ten thousands.',
          '7 is in the ten thousands place.',
          'Its value is 7 × 10,000 = 70,000.',
        ],
        feedback: {
          0: 'Count the places again. The 4 is in the thousands place; the 7 is one place further left.',
          2: 'The 3 is in the hundred thousands place, not the 7.',
          3: '7 is the digit. Its value depends on its place.',
        },
      },
      {
        prompt: 'Find the LCM of 4 and 6.',
        options: ['24', '2', '12', '10'],
        answerIndex: 2,
        steps: [
          'Multiples of 4: 4, 8, 12, 16, …',
          'Multiples of 6: 6, 12, 18, …',
          'The lowest common multiple is 12.',
        ],
        feedback: {
          0: '24 is a common multiple, but 12 is smaller.',
          1: '2 is the HCF. The LCM is the smallest number both divide into.',
          3: '10 is 4 + 6. Look for the smallest number in both times tables.',
        },
      },
      {
        prompt: 'Round 4,786 to the nearest hundred.',
        options: ['4,800', '4,700', '5,000', '4,790'],
        answerIndex: 0,
        steps: [
          'The hundreds digit is 7. Look at the next digit, the tens: 8.',
          '8 is 5 or more, so round up.',
          '4,786 rounds to 4,800.',
        ],
        feedback: {
          1: 'The tens digit is 8, which is 5 or more, so round up.',
          2: '5,000 is the nearest thousand.',
          3: '4,790 is the nearest ten.',
        },
      },
      {
        prompt: 'Which of these is a prime number?',
        options: ['21', '27', '33', '29'],
        answerIndex: 3,
        steps: [
          'A prime number has exactly two factors: 1 and itself.',
          '21 = 3 × 7, 27 = 3 × 9 and 33 = 3 × 11 all have other factors.',
          '29 can only be divided by 1 and 29, so it is prime.',
        ],
        feedback: {
          0: '21 = 3 × 7, so it is not prime.',
          1: '27 = 3 × 9, so it is not prime.',
          2: '33 = 3 × 11, so it is not prime.',
        },
      },
      {
        prompt: 'Find the HCF of 18 and 24.',
        options: ['3', '6', '72', '12'],
        answerIndex: 1,
        steps: [
          'Factors of 18: 1, 2, 3, 6, 9, 18.',
          'Factors of 24: 1, 2, 3, 4, 6, 8, 12, 24.',
          'The highest common factor is 6.',
        ],
        feedback: {
          0: '3 divides both, but 6 is a larger common factor.',
          2: '72 is the LCM. The HCF is the biggest number that divides both.',
          3: '12 divides 24 but not 18.',
        },
      },
    ],
  },
  {
    id: 'common-entrance-mathematics-fractions-v1',
    exam: 'common-entrance',
    subject: 'Mathematics',
    topic: 'Fractions and decimals',
    description: 'Adding, comparing and converting',
    questions: [
      {
        prompt: 'Add 1/2 + 1/3.',
        options: ['2/5', '1/6', '5/6', '2/6'],
        answerIndex: 2,
        steps: [
          'Change both fractions to sixths: 1/2 = 3/6 and 1/3 = 2/6.',
          '3/6 + 2/6 = 5/6.',
        ],
        feedback: {
          0: 'Don’t add the tops and bottoms. Use sixths: 3/6 + 2/6.',
          1: '1/6 is 1/2 × 1/3. The question asks you to add.',
          3: 'Change 1/2 to sixths too: 1/2 = 3/6.',
        },
      },
      {
        prompt: 'Write 3/4 as a decimal.',
        options: ['0.75', '0.34', '3.4', '0.25'],
        answerIndex: 0,
        steps: [
          'A fraction means top ÷ bottom: 3 ÷ 4.',
          '3/4 = 75/100 = 0.75.',
        ],
        feedback: {
          1: 'Don’t just write the digits together. Work out 3 ÷ 4.',
          2: '3/4 is less than 1, so its decimal is less than 1.',
          3: '0.25 is 1/4. Three quarters is three times that: 0.75.',
        },
      },
      {
        prompt: 'Which fraction is the largest: 3/5, 2/3, 1/2 or 5/8?',
        options: ['3/5', '2/3', '1/2', '5/8'],
        answerIndex: 1,
        steps: [
          'Change each fraction to a decimal.',
          '3/5 = 0.6, 2/3 ≈ 0.67, 1/2 = 0.5, 5/8 = 0.625.',
          '0.67 is the largest, so 2/3 is the largest.',
        ],
        feedback: {
          0: '3/5 = 0.6, which is less than 2/3 (about 0.67).',
          2: '1/2 is the smallest of the four.',
          3: '5/8 = 0.625, a little less than 2/3 (about 0.67).',
        },
      },
      {
        prompt: 'Work out 2.5 × 4.',
        options: ['6.5', '1.0', '100', '10'],
        answerIndex: 3,
        steps: [
          'Ignore the decimal point: 25 × 4 = 100.',
          '2.5 has one decimal place, so the answer has one: 10.0.',
          '2.5 × 4 = 10.',
        ],
        feedback: {
          0: '6.5 is 2.5 + 4. The question asks you to multiply.',
          1: 'Count the decimal places again: 2.5 has only one.',
          2: 'Put the decimal point back: 2.5 has one decimal place.',
        },
      },
      {
        prompt: 'What is 3/5 of 40?',
        options: ['8', '24', '15', '120'],
        answerIndex: 1,
        steps: ['Find 1/5 of 40: 40 ÷ 5 = 8.', 'Multiply by 3: 8 × 3 = 24.'],
        feedback: {
          0: '8 is 1/5 of 40. Multiply it by 3.',
          2: 'Divide 40 by 5, then multiply by 3.',
          3: 'Divide by 5 as well: 40 × 3 ÷ 5.',
        },
      },
    ],
  },
  {
    id: 'common-entrance-mathematics-measurement-v1',
    exam: 'common-entrance',
    subject: 'Mathematics',
    topic: 'Measurement and shapes',
    description: 'Length, perimeter, area, time and angles',
    questions: [
      {
        prompt: 'Find the perimeter of a square with sides of 9 cm.',
        options: ['81 cm', '18 cm', '36 cm', '27 cm'],
        answerIndex: 2,
        steps: ['A square has 4 equal sides.', 'Perimeter = 4 × 9 cm = 36 cm.'],
        feedback: {
          0: '81 is the area (9 × 9). Perimeter is the distance around.',
          1: 'A square has 4 sides, not 2.',
          3: 'A square has 4 sides, not 3.',
        },
      },
      {
        prompt: 'Change 2.4 km to metres.',
        options: ['2,400 m', '240 m', '24,000 m', '24 m'],
        answerIndex: 0,
        steps: ['1 km = 1,000 m.', '2.4 × 1,000 = 2,400 m.'],
        feedback: {
          1: '1 km = 1,000 m, so multiply by 1,000, not 100.',
          2: 'Multiply by 1,000, not 10,000.',
          3: 'Multiply by 1,000, not 10.',
        },
      },
      {
        prompt:
          'Find the area of a triangle with a base of 10 cm and a height of 6 cm.',
        options: ['60 cm²', '30 cm²', '16 cm²', '32 cm²'],
        answerIndex: 1,
        steps: [
          'Area of a triangle = ½ × base × height.',
          '½ × 10 × 6 = 30 cm².',
        ],
        feedback: {
          0: 'Remember to halve it: area = ½ × base × height.',
          2: 'Multiply the base and height; don’t add them.',
          3: 'Use ½ × base × height.',
        },
      },
      {
        prompt:
          'A lesson starts at 9:45 a.m. and lasts 1 hour 35 minutes. When does it end?',
        options: ['11:10 a.m.', '10:20 a.m.', '11:30 a.m.', '11:20 a.m.'],
        answerIndex: 3,
        steps: [
          'Add 1 hour: 9:45 a.m. → 10:45 a.m.',
          'Add 35 minutes: 15 minutes takes it to 11:00, then 20 more minutes.',
          'The lesson ends at 11:20 a.m.',
        ],
        feedback: {
          0: 'Add the minutes carefully: 45 + 35 = 80 minutes, which is 1 hour 20 minutes.',
          1: 'Add the 1 hour as well as the 35 minutes.',
          2: 'Check the minutes: 45 + 35 = 80 minutes = 1 hour 20 minutes.',
        },
      },
      {
        prompt: 'How many degrees are there in a right angle?',
        options: ['180°', '90°', '45°', '360°'],
        answerIndex: 1,
        steps: [
          'A full turn is 360°.',
          'A right angle is a quarter turn: 360° ÷ 4 = 90°.',
        ],
        feedback: {
          0: '180° is a straight line (half a turn).',
          2: '45° is half a right angle.',
          3: '360° is a full turn.',
        },
      },
    ],
  },
  {
    id: 'common-entrance-mathematics-problems-v1',
    exam: 'common-entrance',
    subject: 'Mathematics',
    topic: 'Everyday problems',
    description: 'Money, ratio, averages and percentages',
    questions: [
      {
        prompt:
          'Ada buys 3 pens at ₦150 each and pays with a ₦1,000 note. How much change does she get?',
        options: ['₦450', '₦550', '₦850', '₦650'],
        answerIndex: 1,
        steps: [
          'Cost of the pens: 3 × ₦150 = ₦450.',
          'Change: ₦1,000 − ₦450 = ₦550.',
        ],
        feedback: {
          0: '₦450 is the cost of the pens. Subtract it from ₦1,000.',
          2: 'Multiply ₦150 by 3 before subtracting.',
          3: 'Check the cost: 3 × ₦150 = ₦450.',
        },
      },
      {
        prompt:
          'Tunde and Bisi share 24 sweets in the ratio 1 : 3. How many sweets does Bisi get?',
        options: ['6', '8', '12', '18'],
        answerIndex: 3,
        steps: [
          'The ratio has 1 + 3 = 4 parts.',
          'Each part is 24 ÷ 4 = 6 sweets.',
          'Bisi gets 3 parts: 3 × 6 = 18.',
        ],
        feedback: {
          0: '6 is Tunde’s share (1 part).',
          1: 'There are 1 + 3 = 4 parts, so each part is 6 sweets.',
          2: 'The shares are not equal. Bisi gets 3 parts out of 4.',
        },
      },
      {
        prompt: 'Find the average of 12, 15 and 18.',
        options: ['15', '45', '18', '14'],
        answerIndex: 0,
        steps: [
          'Add the numbers: 12 + 15 + 18 = 45.',
          'Divide by how many there are: 45 ÷ 3 = 15.',
        ],
        feedback: {
          1: '45 is the total. Divide it by 3.',
          2: '18 is the largest number, not the average.',
          3: 'Check the total: 12 + 15 + 18 = 45.',
        },
      },
      {
        prompt: 'What is 25% of ₦800?',
        options: ['₦25', '₦400', '₦200', '₦320'],
        answerIndex: 2,
        steps: ['25% is one quarter.', '₦800 ÷ 4 = ₦200.'],
        feedback: {
          0: '25% means 25 out of every 100, so work out 25/100 × ₦800.',
          1: '₦400 is 50% (half).',
          3: '₦320 is 40%. 25% is one quarter.',
        },
      },
      {
        prompt:
          'A car travels 60 km in 1 hour. How far does it travel in 3½ hours at the same speed?',
        options: ['180 km', '210 km', '240 km', '63.5 km'],
        answerIndex: 1,
        steps: [
          'Distance = speed × time.',
          '60 × 3 = 180 km, and half an hour adds 30 km.',
          '180 + 30 = 210 km.',
        ],
        feedback: {
          0: 'Include the half hour: 3½ × 60.',
          2: '240 km would take 4 hours.',
          3: 'Multiply the speed by the time; don’t add them.',
        },
      },
    ],
  },
];

export const commonEntranceMock: BundledMock = {
  id: 'common-entrance-mathematics-short-mock-v1',
  exam: 'common-entrance',
  subject: 'Mathematics',
  durationMinutes: 15,
  questions: [
    {
      prompt: 'Add 3,456 + 2,789.',
      options: ['5,245', '6,245', '6,135', '6,345'],
      answerIndex: 1,
      steps: [
        'Add the ones: 6 + 9 = 15. Write 5, carry 1.',
        'Tens: 5 + 8 + 1 = 14. Write 4, carry 1. Hundreds: 4 + 7 + 1 = 12. Write 2, carry 1.',
        'Thousands: 3 + 2 + 1 = 6. The answer is 6,245.',
      ],
    },
    {
      prompt: 'Subtract 1,000 − 386.',
      options: ['714', '624', '614', '686'],
      answerIndex: 2,
      steps: [
        '1,000 − 300 = 700.',
        '700 − 86 = 614.',
        'Check: 614 + 386 = 1,000.',
      ],
    },
    {
      prompt: 'Multiply 125 × 8.',
      options: ['1,000', '1,250', '900', '1,008'],
      answerIndex: 0,
      steps: ['100 × 8 = 800 and 25 × 8 = 200.', '800 + 200 = 1,000.'],
    },
    {
      prompt: 'Write 0.6 as a fraction in its lowest terms.',
      options: ['6/10', '1/6', '2/3', '3/5'],
      answerIndex: 3,
      steps: ['0.6 = 6/10.', 'Divide the top and bottom by 2: 6/10 = 3/5.'],
    },
    {
      prompt: 'What is the next number in the pattern 3, 7, 11, 15, …?',
      options: ['18', '19', '20', '21'],
      answerIndex: 1,
      steps: ['Each number is 4 more than the one before.', '15 + 4 = 19.'],
    },
    {
      prompt: 'How many minutes are there in 2½ hours?',
      options: ['130', '250', '150', '120'],
      answerIndex: 2,
      steps: [
        '2 hours = 2 × 60 = 120 minutes.',
        'Half an hour = 30 minutes.',
        '120 + 30 = 150 minutes.',
      ],
    },
    {
      prompt:
        'A rectangle has an area of 48 cm² and a length of 8 cm. Find its width.',
      options: ['6 cm', '40 cm', '56 cm', '4 cm'],
      answerIndex: 0,
      steps: [
        'Area = length × width, so width = area ÷ length.',
        '48 ÷ 8 = 6 cm.',
      ],
    },
    {
      prompt:
        'A shirt costs ₦2,000. In a sale, the price is reduced by 10%. What is the new price?',
      options: ['₦200', '₦1,900', '₦2,200', '₦1,800'],
      answerIndex: 3,
      steps: ['10% of ₦2,000 = ₦200.', 'New price = ₦2,000 − ₦200 = ₦1,800.'],
    },
    {
      prompt: 'Write 12/18 in its lowest terms.',
      options: ['6/9', '2/3', '3/4', '1/2'],
      answerIndex: 1,
      steps: [
        'The HCF of 12 and 18 is 6.',
        '12 ÷ 6 = 2 and 18 ÷ 6 = 3, so 12/18 = 2/3.',
      ],
    },
    {
      prompt: 'Find the missing number: 7 × ? = 56.',
      options: ['7', '9', '8', '49'],
      answerIndex: 2,
      steps: ['Divide: 56 ÷ 7 = 8.', 'Check: 7 × 8 = 56.'],
    },
  ],
};
