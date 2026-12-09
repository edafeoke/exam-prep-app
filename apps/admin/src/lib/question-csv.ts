import { questionDraftSchema, type QuestionDraft } from '@exam-prep/validation';

export const csvColumns = [
  'type',
  'topic',
  'question',
  'option_a',
  'option_b',
  'option_c',
  'option_d',
  'answer',
  'step_1',
  'step_2',
  'step_3',
  'step_4',
  'step_5',
  'step_6',
] as const;

export const csvTemplate = [
  csvColumns.join(','),
  'practice,Algebra,"Solve for x: 3x + 5 = 20",3,5,15,25,B,"Subtract 5 from both sides: 3x = 15","Divide both sides by 3: x = 5",,,,',
  'mock,Statistics,"Find the mean of 2, 4, 6 and 8",4,5,6,20,B,"Add the numbers: 2 + 4 + 6 + 8 = 20","Divide by how many there are: 20 ÷ 4 = 5",,,,',
].join('\n');

/** Splits CSV text into rows, honouring quotes, doubled quotes and newlines in quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]!;
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim()));
}

export interface CsvProblem {
  row: number;
  message: string;
}

/** Reads a filled-in template into question drafts, listing every problem by row. */
export function readQuestionCsv(text: string): {
  questions: QuestionDraft[];
  problems: CsvProblem[];
} {
  const [header, ...rows] = parseCsv(text);
  if (!header)
    return {
      questions: [],
      problems: [{ row: 1, message: 'The file is empty.' }],
    };
  const names = header.map((cell) =>
    cell.trim().toLowerCase().replace(/\s+/g, '_'),
  );
  const missing = csvColumns
    .slice(0, 10)
    .filter((column) => !names.includes(column));
  if (missing.length)
    return {
      questions: [],
      problems: [
        {
          row: 1,
          message: `Missing column${missing.length === 1 ? '' : 's'}: ${missing.join(', ')}. Start from the template.`,
        },
      ],
    };
  const questions: QuestionDraft[] = [];
  const problems: CsvProblem[] = [];
  rows.forEach((cells, index) => {
    const row = index + 2;
    const cell = (column: string) =>
      (cells[names.indexOf(column)] ?? '').trim();
    const type = cell('type').toLowerCase();
    const answer = cell('answer').toUpperCase();
    if (type !== 'practice' && type !== 'mock') {
      problems.push({ row, message: 'Type must be “practice” or “mock”.' });
      return;
    }
    if (!/^[ABCD]$/.test(answer)) {
      problems.push({ row, message: 'Answer must be A, B, C or D.' });
      return;
    }
    const parsed = questionDraftSchema.safeParse({
      kind: type === 'mock' ? 'MOCK' : 'PRACTICE',
      topic: cell('topic'),
      prompt: cell('question'),
      options: ['option_a', 'option_b', 'option_c', 'option_d'].map(cell),
      answerIndex: 'ABCD'.indexOf(answer),
      steps: csvColumns
        .filter((column) => column.startsWith('step_'))
        .map(cell)
        .filter(Boolean),
    });
    if (parsed.success) questions.push(parsed.data);
    else {
      const issue = parsed.error.issues[0]!;
      const where =
        issue.path[0] === 'steps'
          ? 'Steps'
          : issue.path[0] === 'options'
            ? 'Options'
            : String(issue.path[0] ?? '');
      const label = { prompt: 'Question', topic: 'Topic' }[where] ?? where;
      const message =
        issue.path[0] === 'steps' && issue.code === 'too_small'
          ? 'Add at least two explanation steps.'
          : `${label}: ${issue.message}`;
      problems.push({ row, message });
    }
  });
  return { questions, problems };
}
