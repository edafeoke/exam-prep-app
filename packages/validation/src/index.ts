import { examSlugs, userRoles } from '@exam-prep/shared-types';
import { z } from 'zod';

export const examSlugSchema = z.enum(examSlugs);

export const devSignInSchema = z.strictObject({
  token: z.string().min(32).max(256),
  role: z.enum(userRoles),
});

export type DevSignInInput = z.infer<typeof devSignInSchema>;

export const syncBatchSchema = z.strictObject({
  events: z
    .array(
      z.strictObject({
        id: z.uuid().transform((id) => id.toLowerCase()),
        kind: z.literal('exam-selected'),
        payload: z.strictObject({ exam: examSlugSchema }),
        occurredAt: z.iso.datetime(),
      }),
    )
    .min(1)
    .max(50),
});

export type SyncBatch = z.infer<typeof syncBatchSchema>;

export const seniorWaecMathPackPath = 'questions/packs/senior-waec-maths';
export const questionBankLimit = 60;
const topicName = z.string().trim().min(1).max(80);
const questionContent = {
  prompt: z.string().trim().min(1).max(600),
  options: z
    .array(z.string().trim().min(1).max(160))
    .length(4)
    .refine(
      (options) =>
        new Set(options.map((option) => option.toLowerCase())).size === 4,
      'Use four distinct answer options',
    ),
  answerIndex: z.int().min(0).max(3),
  steps: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(300)
        .regex(/^[^\r\n]+$/, 'Use one line per step'),
    )
    .min(2)
    .max(6),
};

export const questionDraftSchema = z.strictObject({
  ...questionContent,
  topic: topicName,
  kind: z.enum(['PRACTICE', 'MOCK']),
});

export const questionRevisionSchema = z.strictObject({
  revision: z.int().positive(),
});
export const questionEditSchema = questionDraftSchema.extend(
  questionRevisionSchema.shape,
);

const packQuestion = z.strictObject(questionContent);
export const questionPackSchema = z
  .strictObject({
    version: z.int().positive(),
    publishedAt: z.iso.datetime(),
    practice: z
      .array(
        z.strictObject({
          topic: topicName,
          questions: z.array(packQuestion).min(1).max(questionBankLimit),
        }),
      )
      .max(questionBankLimit),
    mock: z.array(packQuestion).max(questionBankLimit),
  })
  .refine(({ practice, mock }) => {
    const count =
      mock.length +
      practice.reduce((total, set) => total + set.questions.length, 0);
    return count > 0 && count <= questionBankLimit;
  }, 'A pack must contain at least one question and stay within the question limit');

export type QuestionDraft = z.infer<typeof questionDraftSchema>;
export type QuestionEdit = z.infer<typeof questionEditSchema>;
export type QuestionRevision = z.infer<typeof questionRevisionSchema>;
export type QuestionPack = z.infer<typeof questionPackSchema>;
export type QuestionBankEntry = QuestionEdit & {
  id: string;
  reviewed: boolean;
};
export type QuestionBank = {
  questions: QuestionBankEntry[];
  latestVersion: number | null;
};

const studentEmail = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const emailSignInSchema = z.strictObject({
  email: studentEmail,
  password: z.string().min(1, 'Enter your password').max(128),
});

export const emailRegistrationSchema = emailSignInSchema.extend({
  password: z.string().min(12, 'Use at least 12 characters').max(128),
});

export const phoneRequestSchema = z.strictObject({
  phone: z
    .string()
    .trim()
    .max(32)
    .transform((value) => {
      const digits = value.replace(/[\s()-]/g, '');
      return /^0[789]\d{9}$/.test(digits) ? `+234${digits.slice(1)}` : digits;
    })
    .pipe(
      z
        .string()
        .regex(
          /^\+[1-9]\d{7,14}$/,
          'Enter a Nigerian mobile number or include the international dialling code',
        ),
    ),
});

export const phoneVerificationSchema = z.strictObject({
  challengeId: z.uuid(),
  code: z.string().regex(/^\d{6}$/, 'Enter the six-digit code'),
});

export type EmailSignInInput = z.infer<typeof emailSignInSchema>;
export type PhoneVerificationInput = z.infer<typeof phoneVerificationSchema>;
