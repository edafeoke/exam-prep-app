import type { BundledPracticeSet } from './senior-waec-math.ts';
import type { BundledMock } from './senior-waec-mock.ts';

// Original questions written for Exam Noble at junior secondary (JSS3 / BECE)
// level. Set IDs include the content version so saved attempts keep their
// original questions.
export const juniorWaecMathSets: readonly BundledPracticeSet[] = [
  {
    id: 'junior-waec-mathematics-number-v1',
    exam: 'junior-waec',
    subject: 'Mathematics',
    topic: 'Number and numeration',
    description: 'Fractions, percentages, indices and number bases',
    questions: [
      {
        prompt: 'Simplify 2/3 + 3/4.',
        options: ['5/7', '17/12', '5/12', '1/2'],
        answerIndex: 1,
        steps: [
          'The LCM of 3 and 4 is 12.',
          'Write each fraction over 12: 2/3 = 8/12 and 3/4 = 9/12.',
          'Add the numerators: 8/12 + 9/12 = 17/12, which is 1 5/12.',
        ],
        feedback: {
          0: 'Don’t add the tops and bottoms separately. Find a common denominator first.',
          2: '5/12 leaves out the whole number. 17/12 = 1 5/12.',
          3: 'That is 2/3 × 3/4. The question asks you to add.',
        },
      },
      {
        prompt: 'Express 0.00056 in standard form.',
        options: ['5.6 × 10⁻⁴', '5.6 × 10⁻³', '56 × 10⁻⁵', '5.6 × 10⁴'],
        answerIndex: 0,
        steps: [
          'Standard form is A × 10ⁿ, where A is between 1 and 10.',
          'Move the decimal point to get 5.6. It moves 4 places to the right.',
          'Moving right for a number less than 1 gives a negative power: 5.6 × 10⁻⁴.',
        ],
        feedback: {
          1: 'Count the moves again: the point moves 4 places, not 3.',
          2: '56 is not between 1 and 10, so this is not standard form.',
          3: 'A number less than 1 needs a negative power of 10.',
        },
      },
      {
        prompt: 'Convert 1011₂ to a number in base ten.',
        options: ['9', '11', '13', '1011'],
        answerIndex: 1,
        steps: [
          'The place values in base two, from the right, are 1, 2, 4 and 8.',
          'Multiply each digit by its place value: 1×8 + 0×4 + 1×2 + 1×1.',
          'Add: 8 + 0 + 2 + 1 = 11.',
        ],
        feedback: {
          0: 'Check each place value: 1×8 + 0×4 + 1×2 + 1×1.',
          2: '13 is 1101₂. The digits may have been read from right to left.',
          3: 'That is the number still in base two. Multiply each digit by its place value.',
        },
      },
      {
        prompt:
          'A trader buys a bag for ₦2,000 and sells it for ₦2,500. Find the percentage profit.',
        options: ['20%', '25%', '50%', '500%'],
        answerIndex: 1,
        steps: [
          'Profit = selling price − cost price = ₦2,500 − ₦2,000 = ₦500.',
          'Percentage profit = profit ÷ cost price × 100.',
          '500 ÷ 2,000 × 100 = 25%.',
        ],
        feedback: {
          0: '20% divides the profit by the selling price. Use the cost price.',
          2: 'Divide the profit, ₦500, by the cost price, ₦2,000.',
          3: 'Write the profit as a fraction of the cost price before multiplying by 100.',
        },
      },
      {
        prompt: 'Evaluate 2³ × 2² ÷ 2⁴.',
        options: ['2', '4', '1', '32'],
        answerIndex: 0,
        steps: [
          'With the same base, add powers when multiplying and subtract when dividing.',
          '3 + 2 − 4 = 1, so the answer is 2¹.',
          '2¹ = 2.',
        ],
        feedback: {
          1: 'Work out the power carefully: 3 + 2 − 4 = 1.',
          2: '1 would be 2⁰. Here the power is 3 + 2 − 4 = 1.',
          3: '32 is 2⁵, the value before dividing by 2⁴.',
        },
      },
    ],
  },
  {
    id: 'junior-waec-mathematics-algebra-v1',
    exam: 'junior-waec',
    subject: 'Mathematics',
    topic: 'Algebra',
    description: 'Expressions, substitution and simple equations',
    questions: [
      {
        prompt: 'Solve for x: 3x + 5 = 20.',
        options: ['5', '25/3', '15', '3'],
        answerIndex: 0,
        steps: [
          'Subtract 5 from both sides: 3x = 15.',
          'Divide both sides by 3: x = 5.',
          'Check: 3 × 5 + 5 = 20.',
        ],
        feedback: {
          1: 'Subtract 5 from both sides; don’t add it.',
          2: '15 is the value of 3x. Divide by 3 to find x.',
          3: 'Check it: 3 × 3 + 5 = 14, not 20.',
        },
      },
      {
        prompt: 'Simplify 5a − 2b − 3a + 6b.',
        options: ['2a + 4b', '8a + 4b', '2a − 8b', '2a + 8b'],
        answerIndex: 0,
        steps: [
          'Group like terms: 5a − 3a and −2b + 6b.',
          '5a − 3a = 2a.',
          '−2b + 6b = 4b, so the answer is 2a + 4b.',
        ],
        feedback: {
          1: '−3a takes 3a away from 5a.',
          2: '−2b + 6b is +4b.',
          3: 'The minus sign on 2b matters: −2b + 6b = 4b.',
        },
      },
      {
        prompt: 'If p = 3 and q = −2, find the value of p² − 2q.',
        options: ['5', '13', '10', '2'],
        answerIndex: 1,
        steps: [
          'p² = 3 × 3 = 9.',
          '2q = 2 × (−2) = −4.',
          'p² − 2q = 9 − (−4) = 9 + 4 = 13.',
        ],
        feedback: {
          0: '2q is −4, and subtracting a negative adds: 9 − (−4) = 13.',
          2: 'p² means 3 × 3 = 9, not 3 × 2.',
          3: 'p² is 9, and subtracting −4 adds 4.',
        },
      },
      {
        prompt: 'Factorise 6x + 9.',
        options: ['3(2x + 3)', '3(2x + 9)', '6(x + 3)', '3x(2 + 3)'],
        answerIndex: 0,
        steps: [
          'The highest common factor of 6 and 9 is 3.',
          'Divide each term by 3: 6x ÷ 3 = 2x and 9 ÷ 3 = 3.',
          'So 6x + 9 = 3(2x + 3). Expand to check.',
        ],
        feedback: {
          1: 'Divide 9 by 3 as well.',
          2: '6 does not divide 9 exactly. The HCF of 6 and 9 is 3.',
          3: 'x is only in the first term, so it can’t be taken outside.',
        },
      },
      {
        prompt: 'Solve (x − 2)/3 = 4.',
        options: ['14', '10', '6', '18'],
        answerIndex: 0,
        steps: [
          'Multiply both sides by 3: x − 2 = 12.',
          'Add 2 to both sides: x = 14.',
          'Check: (14 − 2) ÷ 3 = 4.',
        ],
        feedback: {
          1: 'Add 2 to both sides; don’t subtract it.',
          2: 'Multiply both sides by 3 first, then add 2.',
          3: 'Multiply 4 by 3 first to get 12, then add 2.',
        },
      },
    ],
  },
  {
    id: 'junior-waec-mathematics-geometry-v1',
    exam: 'junior-waec',
    subject: 'Mathematics',
    topic: 'Geometry and mensuration',
    description: 'Angles, perimeter, area and volume',
    questions: [
      {
        prompt:
          'Two angles of a triangle are 47° and 68°. Find the third angle.',
        options: ['65°', '115°', '245°', '75°'],
        answerIndex: 0,
        steps: [
          'The angles in a triangle add up to 180°.',
          '47° + 68° = 115°.',
          '180° − 115° = 65°.',
        ],
        feedback: {
          1: '115° is the sum of the two angles. Subtract it from 180°.',
          2: 'The angles in a triangle add up to 180°, not 360°.',
          3: 'Check the addition: 47° + 68° = 115°.',
        },
      },
      {
        prompt: 'Find the area of a rectangle 12 cm long and 7 cm wide.',
        options: ['84 cm²', '38 cm²', '19 cm²', '168 cm²'],
        answerIndex: 0,
        steps: ['Area of a rectangle = length × width.', '12 × 7 = 84 cm².'],
        feedback: {
          1: '38 cm is the perimeter. Area is length × width.',
          2: 'Multiply the length and width; don’t add them.',
          3: 'That is double the area. Multiply 12 × 7 once.',
        },
      },
      {
        prompt: 'Find the sum of the interior angles of a pentagon.',
        options: ['540°', '360°', '720°', '900°'],
        answerIndex: 0,
        steps: [
          'Sum of interior angles = (n − 2) × 180°.',
          'A pentagon has 5 sides, so n = 5.',
          '(5 − 2) × 180° = 3 × 180° = 540°.',
        ],
        feedback: {
          1: '360° is the total for a quadrilateral (4 sides).',
          2: '720° is for a hexagon. Use n = 5.',
          3: 'Use n − 2, not n: (5 − 2) × 180°.',
        },
      },
      {
        prompt:
          'A right-angled triangle has shorter sides of 6 cm and 8 cm. Find the longest side.',
        options: ['10 cm', '14 cm', '48 cm', '100 cm'],
        answerIndex: 0,
        steps: [
          'By Pythagoras’ theorem, hypotenuse² = 6² + 8².',
          '36 + 64 = 100.',
          'The square root of 100 is 10, so the side is 10 cm.',
        ],
        feedback: {
          1: 'Square the sides before adding: 6² + 8².',
          2: '48 is 6 × 8. Use Pythagoras’ theorem.',
          3: '100 is the square of the side. Take the square root.',
        },
      },
      {
        prompt: 'Find the volume of a cuboid 5 cm by 4 cm by 3 cm.',
        options: ['60 cm³', '12 cm³', '94 cm³', '47 cm³'],
        answerIndex: 0,
        steps: [
          'Volume of a cuboid = length × width × height.',
          '5 × 4 × 3 = 60 cm³.',
        ],
        feedback: {
          1: 'Multiply the three sides; 5 + 4 + 3 adds them.',
          2: '94 cm² is the surface area. Volume is length × width × height.',
          3: 'That is half the surface area. Multiply the three sides.',
        },
      },
    ],
  },
  {
    id: 'junior-waec-mathematics-statistics-v1',
    exam: 'junior-waec',
    subject: 'Mathematics',
    topic: 'Statistics and probability',
    description: 'Mean, median, mode and chance',
    questions: [
      {
        prompt: 'Find the mean of 4, 7, 9, 3 and 7.',
        options: ['6', '7', '30', '5'],
        answerIndex: 0,
        steps: [
          'Add the values: 4 + 7 + 9 + 3 + 7 = 30.',
          'There are 5 values.',
          'Mean = 30 ÷ 5 = 6.',
        ],
        feedback: {
          1: '7 is the median and the mode. The mean is the total ÷ the number of values.',
          2: '30 is the total. Divide it by the number of values, 5.',
          3: 'Check the total: 4 + 7 + 9 + 3 + 7 = 30.',
        },
      },
      {
        prompt: 'Find the median of 12, 5, 8, 15, 10 and 6.',
        options: ['9', '8', '11.5', '10'],
        answerIndex: 0,
        steps: [
          'Arrange in order: 5, 6, 8, 10, 12, 15.',
          'With 6 values, the median is halfway between the 3rd and 4th: 8 and 10.',
          '(8 + 10) ÷ 2 = 9.',
        ],
        feedback: {
          1: 'There are two middle values, 8 and 10. Find the number halfway between them.',
          2: 'Arrange the values in order first.',
          3: 'There are two middle values, 8 and 10. Find the number halfway between them.',
        },
      },
      {
        prompt: 'Find the mode of 2, 3, 3, 5, 6, 6, 6, 8.',
        options: ['6', '3', '5.5', '8'],
        answerIndex: 0,
        steps: [
          'The mode is the value that appears most often.',
          '6 appears three times, more than any other value.',
        ],
        feedback: {
          1: '3 appears twice, but 6 appears three times.',
          2: '5.5 is the median. The mode is the most frequent value.',
          3: 'The largest value is not the mode. Look for the most frequent one.',
        },
      },
      {
        prompt:
          'A bag holds 3 red balls and 5 blue balls. One ball is picked at random. What is the probability that it is red?',
        options: ['3/8', '3/5', '5/8', '1/3'],
        answerIndex: 0,
        steps: [
          'There are 3 + 5 = 8 balls in all.',
          '3 of them are red.',
          'Probability of red = 3/8.',
        ],
        feedback: {
          1: 'Divide by the total number of balls, 8, not by the blue balls.',
          2: '5/8 is the probability of blue.',
          3: 'There are 3 red balls out of 8, not out of 9.',
        },
      },
      {
        prompt:
          'A fair die is thrown once. What is the probability of getting a number greater than 4?',
        options: ['1/3', '1/6', '1/2', '2/3'],
        answerIndex: 0,
        steps: [
          'A die has 6 equally likely outcomes: 1 to 6.',
          'The numbers greater than 4 are 5 and 6: 2 outcomes.',
          'Probability = 2/6 = 1/3.',
        ],
        feedback: {
          1: 'Both 5 and 6 are greater than 4.',
          2: '4 is not greater than 4. Only 5 and 6 count.',
          3: '2/3 is the chance of 4 or less.',
        },
      },
    ],
  },
];

export const juniorWaecMock: BundledMock = {
  id: 'junior-waec-mathematics-short-mock-v1',
  exam: 'junior-waec',
  subject: 'Mathematics',
  durationMinutes: 15,
  questions: [
    {
      prompt: 'Simplify 1½ × 2/3.',
      options: ['1', '2/3', '1⅓', '3'],
      answerIndex: 0,
      steps: [
        'Write 1½ as an improper fraction: 3/2.',
        '3/2 × 2/3 = 6/6.',
        '6/6 = 1.',
      ],
    },
    {
      prompt: 'Write 0.04738 correct to 2 significant figures.',
      options: ['0.047', '0.05', '0.0474', '0.04'],
      answerIndex: 0,
      steps: [
        'Leading zeros are not significant. The first significant figure is 4.',
        'The first two significant figures are 4 and 7; the next digit is 3.',
        '3 is less than 5, so round down: 0.047.',
      ],
    },
    {
      prompt: 'Convert 23 (base ten) to base two.',
      options: ['10111', '11101', '10011', '11011'],
      answerIndex: 0,
      steps: [
        'Divide by 2 repeatedly: 23 → 11 r1, 11 → 5 r1, 5 → 2 r1, 2 → 1 r0, 1 → 0 r1.',
        'Read the remainders from the bottom up: 10111.',
        'Check: 16 + 4 + 2 + 1 = 23.',
      ],
    },
    {
      prompt: 'Solve 5x − 7 = 2x + 8.',
      options: ['5', '1/3', '3', '15'],
      answerIndex: 0,
      steps: [
        'Subtract 2x from both sides: 3x − 7 = 8.',
        'Add 7 to both sides: 3x = 15.',
        'Divide by 3: x = 5.',
      ],
    },
    {
      prompt: 'Expand and simplify 3(x − 4) + 2x.',
      options: ['5x − 12', '5x − 4', '3x − 12', '5x + 12'],
      answerIndex: 0,
      steps: [
        'Multiply out the brackets: 3(x − 4) = 3x − 12.',
        'Add 2x: 3x − 12 + 2x.',
        'Collect like terms: 5x − 12.',
      ],
    },
    {
      prompt:
        'Each exterior angle of a regular polygon is 45°. How many sides does it have?',
      options: ['6', '8', '9', '10'],
      answerIndex: 1,
      steps: [
        'The exterior angles of any polygon add up to 360°.',
        'Number of sides = 360° ÷ 45° = 8.',
      ],
    },
    {
      prompt:
        'Find the circumference of a circle of radius 7 cm. (Take π = 22/7.)',
      options: ['22 cm', '44 cm', '154 cm', '88 cm'],
      answerIndex: 1,
      steps: [
        'Circumference = 2πr.',
        '2 × 22/7 × 7 = 44 cm.',
        '154 cm² would be the area, πr².',
      ],
    },
    {
      prompt: 'Find the simple interest on ₦5,000 at 4% per annum for 3 years.',
      options: ['₦600', '₦200', '₦5,600', '₦60'],
      answerIndex: 0,
      steps: [
        'Simple interest = P × R × T ÷ 100.',
        '5,000 × 4 × 3 ÷ 100 = ₦600.',
        '₦5,600 would be the amount (principal + interest), not the interest.',
      ],
    },
    {
      prompt:
        'The mean of three numbers is 8. Two of the numbers are 5 and 9. Find the third number.',
      options: ['10', '8', '7', '14'],
      answerIndex: 0,
      steps: [
        'The total of the three numbers = 3 × 8 = 24.',
        '5 + 9 = 14.',
        'Third number = 24 − 14 = 10.',
      ],
    },
    {
      prompt:
        'The ratio of boys to girls in a class is 3 : 5. There are 40 students. How many are girls?',
      options: ['15', '25', '24', '8'],
      answerIndex: 1,
      steps: [
        'The ratio has 3 + 5 = 8 parts.',
        'Each part is 40 ÷ 8 = 5 students.',
        'Girls = 5 parts × 5 = 25.',
      ],
    },
  ],
};
