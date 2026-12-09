import type { ExamSlug } from '@exam-prep/shared-types';
import {
  commonEntranceMathSets,
  commonEntranceMock,
} from './common-entrance-math.ts';
import { juniorWaecMathSets, juniorWaecMock } from './junior-waec-math.ts';
import {
  seniorWaecMathSets,
  type BundledPracticeSet,
} from './senior-waec-math.ts';
import { seniorWaecMock, type BundledMock } from './senior-waec-mock.ts';

/** What an exam can be studied with in the app, offline. */
export interface ExamContent {
  exam: ExamSlug;
  subject: string;
  practiceSets: readonly BundledPracticeSet[];
  mock: BundledMock;
  /** Reviewed questions can also be downloaded from the API. */
  downloadablePack: boolean;
}

export const studyContent: Partial<Record<ExamSlug, ExamContent>> = {
  'common-entrance': {
    exam: 'common-entrance',
    subject: commonEntranceMock.subject,
    practiceSets: commonEntranceMathSets,
    mock: commonEntranceMock,
    downloadablePack: false,
  },
  'senior-waec': {
    exam: 'senior-waec',
    subject: seniorWaecMock.subject,
    practiceSets: seniorWaecMathSets,
    mock: seniorWaecMock,
    downloadablePack: true,
  },
  'junior-waec': {
    exam: 'junior-waec',
    subject: juniorWaecMock.subject,
    practiceSets: juniorWaecMathSets,
    mock: juniorWaecMock,
    downloadablePack: false,
  },
};

export const bundledPracticeSets = Object.values(studyContent).flatMap(
  (content) => content.practiceSets,
);

export function studyContentFor(
  exam: ExamSlug | null | undefined,
): ExamContent | null {
  return exam ? (studyContent[exam] ?? null) : null;
}

/** True when the exam has practice sets and a mock in the app. */
export function hasStudyContent(
  exam: ExamSlug | null | undefined,
): exam is ExamSlug {
  return studyContentFor(exam) !== null;
}
