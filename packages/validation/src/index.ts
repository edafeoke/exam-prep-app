import { examSlugs, userRoles } from '@exam-prep/shared-types';
import { z } from 'zod';

export const examSlugSchema = z.enum(examSlugs);

export const devSignInSchema = z.strictObject({
  token: z.string().min(32).max(256),
  role: z.enum(userRoles),
});

export type DevSignInInput = z.infer<typeof devSignInSchema>;

const syncEventBase = {
  id: z.uuid().transform((id) => id.toLowerCase()),
  occurredAt: z.iso.datetime(),
};
const resultCount = z.int().min(0).max(200);
const resultFields = {
  exam: examSlugSchema,
  questions: resultCount.min(1),
  correct: resultCount,
};
/** A finished result can't have more right answers than questions. */
const withinQuestions = (value: { questions: number; correct: number }) =>
  value.correct <= value.questions;
const label = z.string().trim().min(1).max(80);

export const syncBatchSchema = z.strictObject({
  events: z
    .array(
      z.discriminatedUnion('kind', [
        z.strictObject({
          ...syncEventBase,
          kind: z.literal('exam-selected'),
          payload: z.strictObject({ exam: examSlugSchema }),
        }),
        z.strictObject({
          ...syncEventBase,
          kind: z.literal('practice-finished'),
          payload: z
            .strictObject({ ...resultFields, subject: label, topic: label })
            .refine(withinQuestions, 'Too many correct'),
        }),
        z.strictObject({
          ...syncEventBase,
          kind: z.literal('mock-finished'),
          payload: z
            .strictObject({
              ...resultFields,
              mockId: label,
              expired: z.boolean(),
            })
            .refine(withinQuestions, 'Too many correct'),
        }),
      ]),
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

const accountPassword = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128, 'Use at most 128 characters');

const webSessionClient = z.literal('web').default('web');
const mobileDeviceSecret = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const accountRegistrationSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, 'Enter your name')
    .max(40, 'Use at most 40 characters'),
  email: studentEmail,
  password: accountPassword,
  exam: examSlugSchema,
  client: webSessionClient,
});

export const accountSignInSchema = z.strictObject({
  email: studentEmail,
  password: z.string().min(1, 'Enter your password').max(128),
  client: webSessionClient,
});

export const refreshTokenSchema = z.strictObject({
  refreshToken: z.string().min(1).max(200),
  deviceSecret: mobileDeviceSecret.optional(),
});

export const emailOnlySchema = z.strictObject({ email: studentEmail });

export const oneTimeTokenSchema = z.strictObject({
  token: z.string().min(20).max(200),
});

export const passwordResetSchema = z.strictObject({
  token: z.string().min(20).max(200),
  password: accountPassword,
});

export const authorizeSchema = z.strictObject({
  clientId: z.string().max(60),
  redirectUri: z.string().max(200),
  codeChallenge: z.string().regex(/^[\w-]{43}$/, 'Invalid code challenge'),
  codeChallengeMethod: z.literal('S256'),
});

export const tokenExchangeSchema = z.strictObject({
  grantType: z.literal('authorization_code'),
  clientId: z.string().max(60),
  redirectUri: z.string().max(200),
  code: z.string().min(20).max(200),
  codeVerifier: z.string().min(43).max(128),
  deviceSecret: mobileDeviceSecret,
});

export const mobileDeviceResetSchema = z.strictObject({
  reason: z.string().trim().min(3).max(200),
});

export const accountDeletionSchema = z.strictObject({
  // Accounts made with Google may have no password; they confirm instead.
  password: z.string().min(1, 'Enter your password').max(128).optional(),
  confirm: z.literal('DELETE').optional(),
});

const personName = z
  .string()
  .trim()
  .min(2, 'Enter your name')
  .max(40, 'Use at most 40 characters');

/** The first administrator, while no admin exists. */
export const adminSetupSchema = z.strictObject({
  name: personName,
  email: studentEmail,
  password: accountPassword,
});

const authCode = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, '').toLowerCase())
  .pipe(
    z
      .string()
      .regex(
        /^(\d{6}|[a-z0-9]{10})$/,
        'Enter the 6-digit code or a backup code',
      ),
  );

export const twoFactorCodeSchema = z.strictObject({
  code: authCode,
});

export const twoFactorVerifySchema = z.strictObject({
  challenge: z.string().min(20).max(200),
  code: authCode,
  client: webSessionClient,
});

export const adminInviteSchema = z.strictObject({ email: studentEmail });

export const adminInviteAcceptSchema = z.strictObject({
  token: z.string().min(20).max(200),
  name: personName,
  // A password, or a Google ticket from `auth/google`.
  password: accountPassword.optional(),
  ticket: z.string().min(20).max(4000).optional(),
});

export const googleSignInSchema = z.strictObject({
  code: z.string().min(10).max(2000),
  codeVerifier: z.string().min(43).max(128),
  nonce: z.string().min(16).max(200),
  redirectUri: z.string().max(300),
  client: webSessionClient,
});

export const googleRegistrationSchema = z.strictObject({
  ticket: z.string().min(20).max(4000),
  name: personName,
  exam: examSlugSchema,
  client: webSessionClient,
});

export const ownerTransferSchema = z.strictObject({
  adminId: z.uuid(),
  code: authCode,
});

export type AccountRegistrationInput = z.input<
  typeof accountRegistrationSchema
>;
export type AccountSignInInput = z.input<typeof accountSignInSchema>;
export type PasswordResetInput = z.infer<typeof passwordResetSchema>;

/** Plan details an admin can change. Amounts are in kobo. */
export const planInputSchema = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().min(2).max(160),
  days: z.coerce.number().int().min(1).max(730),
  // Paystack's smallest NGN charge is ₦100.
  amountMinor: z.coerce.number().int().min(10_000).max(100_000_000),
  active: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(100),
});

export const planCreateSchema = planInputSchema.extend({
  id: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Use lowercase letters, numbers and dashes',
    )
    .max(40),
});

export const premiumGrantSchema = z.object({
  days: z.coerce.number().int().min(1).max(366),
  note: z.string().trim().min(3, 'Say why, for the audit log').max(200),
});

export const adminReasonSchema = z.object({
  reason: z.string().trim().min(3, 'Say why, for the audit log').max(200),
});

/** A signed-in student buying for their own account. */
export const accountCheckoutSchema = z.object({
  planId: z.string().trim().min(1).max(40),
});

// ── Admin sections ───────────────────────────────────────────────

const displayName = z
  .string()
  .trim()
  .min(2, 'Use at least 2 characters')
  .max(80);

export const subjectCreateSchema = z.strictObject({
  exam: examSlugSchema,
  name: displayName,
});
export const renameSchema = z.strictObject({ name: displayName });

export const questionImportSchema = z.strictObject({
  questions: z.array(questionDraftSchema).min(1).max(questionBankLimit),
});

export const weeklyQuizQuestionLimits = { min: 5, max: 30 } as const;
export const weeklyQuizMinutes = { min: 5, max: 60 } as const;

export const weeklyQuizCreateSchema = z
  .strictObject({
    exam: examSlugSchema,
    startAt: z.iso.datetime(),
    endAt: z.iso.datetime(),
    durationMinutes: z
      .int()
      .min(weeklyQuizMinutes.min, 'Give at least 5 minutes')
      .max(weeklyQuizMinutes.max, 'Keep it to an hour or less'),
    questionIds: z
      .array(z.uuid())
      .min(
        weeklyQuizQuestionLimits.min,
        `Choose at least ${weeklyQuizQuestionLimits.min} questions`,
      )
      .max(
        weeklyQuizQuestionLimits.max,
        `Choose at most ${weeklyQuizQuestionLimits.max} questions`,
      )
      .refine((ids) => new Set(ids).size === ids.length, 'Repeated question'),
  })
  .refine(
    ({ startAt, endAt }) => {
      const length = Date.parse(endAt) - Date.parse(startAt);
      return length >= 60 * 60 * 1000 && length <= 14 * 24 * 60 * 60 * 1000;
    },
    { message: 'A quiz runs between one hour and 14 days', path: ['endAt'] },
  );

export const weeklyQuizAnswerSchema = z.strictObject({
  question: z.int().min(0).max(99),
  option: z.int().min(0).max(9),
});

export const weeklyQuizSubmitSchema = z.strictObject({
  answers: z.array(z.int().min(0).max(9).nullable()).max(100),
});

export const publicNameLimits = { min: 3, max: 20 } as const;

// Words a public name can't contain. Basic on purpose: admins still reset
// names this misses. Words that are often part of ordinary names (for
// example "dick" in Dickson) only count as a whole word.
const blockedAnywhere = [
  'fuck', 'shit', 'cunt', 'bitch', 'whore', 'slut', 'pussy', 'nigger',
  'nigga', 'faggot', 'bastard', 'wanker', 'asshole', 'rapist', 'porn',
  'penis', 'vagina', 'boobs', 'ashawo', 'ashewo', 'olosho', 'oloshi',
  'werey', 'shege', 'nyash', 'oloriburuku', 'agbaya',
];
const blockedWords = [
  'ass', 'dick', 'cock', 'sex', 'sexy', 'tits', 'fag', 'rape', 'nude',
  'nudes', 'yeye', 'mumu', 'ewu', 'toto', 'kill', 'die',
];
// Names that could pass for staff.
const reservedWords = ['admin', 'administrator', 'moderator', 'staff', 'support', 'official', 'examnoble'];

const lookalikes: Record<string, string> = {
  '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g',
};

/** Whether a name is free of blocked or staff-like words. */
export function isAcceptableName(name: string) {
  const plain = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[0-9]/g, (digit) => lookalikes[digit] ?? digit);
  const squashed = plain.replace(/[^\p{L}]/gu, '');
  const words = plain.split(/[^\p{L}]+/u).filter(Boolean);
  if (blockedAnywhere.some((word) => squashed.includes(word))) return false;
  if (squashed.includes('examnoble')) return false;
  return !words.some(
    (word) => blockedWords.includes(word) || reservedWords.includes(word),
  );
}

/** A public leaderboard name: letters and numbers, single separators. */
export const publicNameSchema = z
  .string()
  .trim()
  .min(publicNameLimits.min, `Use at least ${publicNameLimits.min} characters`)
  .max(publicNameLimits.max, `Use at most ${publicNameLimits.max} characters`)
  .regex(
    /^[\p{L}\p{N}]+(?:[ ._-][\p{L}\p{N}]+)*\.?$/u,
    'Use letters and numbers, with single spaces, dots, dashes or underscores between them',
  )
  .refine(isAcceptableName, 'Choose a different name. This one isn’t allowed.');

export const leaderboardSettingsSchema = z
  .strictObject({
    optIn: z.boolean().optional(),
    publicName: publicNameSchema.nullable().optional(),
  })
  .refine(
    (value) => value.optIn !== undefined || value.publicName !== undefined,
    'Nothing to change',
  );

export const announcementSchema = z.strictObject({
  title: z.string().trim().min(3, 'Add a short title').max(80),
  body: z.string().trim().min(3, 'Write the message').max(600),
  audience: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('all') }),
    z.strictObject({ kind: z.literal('exam'), exam: examSlugSchema }),
    z.strictObject({ kind: z.literal('student'), studentId: z.uuid() }),
  ]),
});

export type AnnouncementInput = z.infer<typeof announcementSchema>;
export type WeeklyQuizInput = z.infer<typeof weeklyQuizCreateSchema>;

/** An Expo push token, as the app gets it from expo-notifications. */
export const pushTokenSchema = z.strictObject({
  token: z
    .string()
    .trim()
    .regex(
      /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$/,
      'Not an Expo push token',
    ),
});

export const pushDeviceSchema = pushTokenSchema.extend({
  platform: z.enum(['ios', 'android']),
});
