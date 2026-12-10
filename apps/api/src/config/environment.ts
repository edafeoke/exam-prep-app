import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
import { z } from 'zod';

const localEnv = resolve(__dirname, '../../../../.env');
if (existsSync(localEnv)) loadEnvFile(localEnv);

const httpUrl = z.url({ protocol: /^https?$/ });
const optionalUrl = z.preprocess(
  (value) => (value === '' ? undefined : value),
  httpUrl.optional(),
);

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    APP_ENV: z.enum(['development', 'test', 'production']),
    API_HOST: z.string().min(1).default('127.0.0.1'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    ADMIN_URL: httpUrl,
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    S3_ENDPOINT: httpUrl,
    S3_SIGNING_ENDPOINT: optionalUrl,
    S3_REGION: z.string().min(1),
    S3_BUCKET: z.string().min(3).max(63),
    S3_ACCESS_KEY: z.string().min(3),
    S3_SECRET_KEY: z.string().min(8),
    S3_FORCE_PATH_STYLE: z.stringbool().default(true),
    JWT_SECRET: z.string().min(32),
    DEV_AUTH_ENABLED: z.stringbool().default(false),
    DEV_AUTH_TOKEN: z.string().optional(),
    // A hosted client demo (for example on Vercel, which always sets
    // NODE_ENV=production). It keeps development sign-in available and must
    // never be set on a real production installation.
    DEMO_DEPLOYMENT: z.stringbool().default(false),
    // Paystack secret key (sk_test_… or sk_live_…). Payments are disabled
    // until it is set.
    PAYSTACK_SECRET_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z
        .string()
        .regex(/^sk_(test|live)_\w+$/, 'Expected a Paystack secret key')
        .optional(),
    ),
    // Public site that hosts the payment page; Paystack returns payers here.
    // Defaults to ADMIN_URL.
    PAYMENTS_SITE_URL: optionalUrl,
    // The Exam Noble website, used in emailed links. Defaults to
    // PAYMENTS_SITE_URL, then ADMIN_URL.
    WEBSITE_URL: optionalUrl,
    // Email delivery through Resend. Without a key, emails are written to
    // the server log instead (development and the hosted demo).
    RESEND_API_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().startsWith('re_', 'Expected a Resend API key').optional(),
    ),
    MAIL_FROM: z.string().min(3).default('Exam Noble <hello@examnoble.com>'),
    // Optional: Expo's push service works without it, but with "enhanced
    // push security" turned on for the Expo project it is required.
    EXPO_ACCESS_TOKEN: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(10).optional(),
    ),
    // Google sign-in. The button appears on the website once both are set.
    GOOGLE_CLIENT_ID: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(10).optional(),
    ),
    GOOGLE_CLIENT_SECRET: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(10).optional(),
    ),
    // Tests only: a stand-in for Google's token endpoint. Ignored in production.
    GOOGLE_TOKEN_URL: optionalUrl,
    // Encrypts authenticator-app secrets. Defaults to a key derived from
    // JWT_SECRET; set it so JWT_SECRET can be rotated without resetting 2FA.
    TWO_FACTOR_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(32).optional(),
    ),
  })
  .superRefine((env, ctx) => {
    const hostedDemo = env.DEMO_DEPLOYMENT;
    if (hostedDemo && env.APP_ENV !== 'development') {
      ctx.addIssue({
        code: 'custom',
        path: ['DEMO_DEPLOYMENT'],
        message: 'A demo deployment must run with APP_ENV=development',
      });
    }
    if (
      env.NODE_ENV === 'production' &&
      env.APP_ENV !== 'production' &&
      !hostedDemo
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['APP_ENV'],
        message: 'Production Node processes require APP_ENV=production',
      });
    }
    if (
      env.DEV_AUTH_ENABLED &&
      (env.APP_ENV !== 'development' ||
        (env.NODE_ENV === 'production' && !hostedDemo))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['DEV_AUTH_ENABLED'],
        message: 'Development authentication may only run in development',
      });
    }
    if (
      env.APP_ENV !== 'production' &&
      env.PAYSTACK_SECRET_KEY?.startsWith('sk_live_')
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['PAYSTACK_SECRET_KEY'],
        message: 'Live Paystack keys may only be used in production',
      });
    }
    if (env.DEV_AUTH_ENABLED && (env.DEV_AUTH_TOKEN?.length ?? 0) < 32) {
      ctx.addIssue({
        code: 'custom',
        path: ['DEV_AUTH_TOKEN'],
        message: 'Provide a generated token of at least 32 characters',
      });
    }
  });

/** The public website that emailed links and payments return to. */
export function websiteUrl(env = readEnvironment()) {
  return (env.WEBSITE_URL ?? env.PAYMENTS_SITE_URL ?? env.ADMIN_URL).replace(
    /\/$/,
    '',
  );
}

export function readEnvironment() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues.map(
      ({ path, message }) => `${path.join('.')}: ${message}`,
    );
    throw new Error(`Invalid server environment: ${issues.join('; ')}`);
  }
  return result.data;
}
