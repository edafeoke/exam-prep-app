'use client';

import Link from 'next/link';
import { useActionState, useState, useTransition } from 'react';
import { examNames, examSlugs, type PremiumPlanSummary } from '@exam-prep/shared-types';
import {
  acceptAdminInvite,
  enableTwoFactor,
  registerWithGoogle,
  setUpFirstAdmin,
  startTwoFactor,
  verifyTwoFactor,
  type FormState,
  type TwoFactorSetupState,
} from '@/app/(auth)/actions';
import { Field, FormAlert, SubmitButton } from './form';
import { PlanOptions } from '@/components/pay/plan-options';
import { isAppFlow, registrationPlanId } from '@/lib/next-path';

/** "Continue with Google", in Google's own wording and mark. */
export function GoogleButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-noble-line bg-white text-base font-semibold text-noble-ink transition-colors hover:bg-noble-pale focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-noble/15"
    >
      <svg aria-hidden viewBox="0 0 48 48" className="size-5">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      Continue with Google
    </a>
  );
}

export function OrDivider() {
  return (
    <div className="my-6 flex items-center gap-4 text-sm text-noble-muted">
      <span className="h-px flex-1 bg-noble-line" />
      or
      <span className="h-px flex-1 bg-noble-line" />
    </div>
  );
}

export function TwoFactorCodeForm({ next }: { next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(verifyTwoFactor, {});
  if (state.expired)
    return (
      <FormAlert>
        {state.error}{' '}
        <Link href={`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold underline">
          Sign in again
        </Link>
      </FormAlert>
    );
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="next" value={next ?? ''} />
      <Field
        label="Code"
        name="code"
        autoComplete="one-time-code"
        inputMode="text"
        autoFocus
        required
        error={state.fields?.code}
        inputClassName="font-mono text-lg tracking-[0.3em]"
        hint="The 6-digit code from your authenticator app, or one of your backup codes."
      />
      <SubmitButton pending="Checking…">Continue</SubmitButton>
    </form>
  );
}

function PasswordPair({ state }: { state: FormState }) {
  return (
    <>
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        error={state.fields?.password}
        hint="At least 10 characters. A password manager helps."
      />
      <Field
        label="Confirm password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        error={state.fields?.confirm}
      />
    </>
  );
}

export function AdminSetupForm() {
  const [state, action] = useActionState<FormState, FormData>(setUpFirstAdmin, {});
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <Field
        label="Your name"
        name="name"
        autoComplete="name"
        required
        defaultValue={state.values?.name}
        error={state.fields?.name}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <PasswordPair state={state} />
      <SubmitButton pending="Creating…">Create the owner account</SubmitButton>
    </form>
  );
}

export function AcceptInviteForm({
  token,
  email,
  google,
}: {
  token: string;
  email: string;
  /** Set when the person has just come back from Google. */
  google?: { name: string; email: string } | null;
}) {
  const [state, action] = useActionState<FormState, FormData>(acceptAdminInvite, {});
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="method" value={google ? 'google' : 'password'} />
      <Field label="Email" name="email-shown" value={google?.email ?? email} readOnly disabled />
      <Field
        label="Your name"
        name="name"
        autoComplete="name"
        required
        defaultValue={state.values?.name ?? google?.name}
        error={state.fields?.name}
      />
      {!google && <PasswordPair state={state} />}
      <SubmitButton pending="Creating your account…">
        {google ? 'Create my admin account with Google' : 'Create my admin account'}
      </SubmitButton>
    </form>
  );
}

export function GoogleRegisterForm({
  next,
  name,
  plans,
}: {
  next?: string;
  name: string;
  plans?: PremiumPlanSummary[];
}) {
  const [state, action] = useActionState<FormState, FormData>(registerWithGoogle, {});
  const legalQuery = isAppFlow(next) ? '?app=1' : '';
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="next" value={next ?? ''} />
      <Field
        label="Your name"
        name="name"
        autoComplete="name"
        required
        defaultValue={state.values?.name ?? name}
        error={state.fields?.name}
        hint="Friends see this in challenges."
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold text-noble-ink">
          Which exam are you preparing for?
        </legend>
        <p className="mb-1 text-sm text-noble-muted">
          This is fixed for your account, so each student needs their own.
        </p>
        {examSlugs.map((slug) => (
          <label
            key={slug}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-noble-line bg-noble-paper px-4 py-3 has-[:checked]:border-noble has-[:checked]:bg-noble-pale"
          >
            <input
              type="radio"
              name="exam"
              value={slug}
              defaultChecked={state.values?.exam === slug}
              className="size-4 accent-[#22794F]"
              required
            />
            <span className="flex flex-col">
              <span className="font-semibold text-noble-ink">
                {examNames[slug]}
              </span>
              {slug === 'jamb' && (
                <span className="text-sm text-noble-muted">
                  Study materials pending
                </span>
              )}
            </span>
          </label>
        ))}
        {state.fields?.exam && <p className="text-sm text-[#A3361F]">Choose your exam</p>}
      </fieldset>
      {plans && plans.length > 0 && (
        <PlanOptions plans={plans} value={state.values?.plan ?? registrationPlanId(plans, next)} includeFree />
      )}
      <label className="flex items-start gap-3 text-[0.95rem] text-noble-muted">
        <input type="checkbox" name="terms" className="mt-1 size-4 accent-[#22794F]" required />
        <span>
          I agree to the{' '}
          <Link href={`/terms${legalQuery}`} target="_blank" className="font-semibold text-noble underline underline-offset-4">Terms</Link>{' '}
          and{' '}
          <Link href={`/privacy${legalQuery}`} target="_blank" className="font-semibold text-noble underline underline-offset-4">Privacy Policy</Link>
          . Under 18? Ask a parent or guardian first.
        </span>
      </label>
      {state.fields?.terms && <p className="-mt-3 text-sm text-[#A3361F]">{state.fields.terms}</p>}
      <SubmitButton pending="Creating your account…">Create my account</SubmitButton>
    </form>
  );
}

/** Step by step: scan the QR code, type the first code, save backup codes. */
export function TwoFactorSetupFlow({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<TwoFactorSetupState>({});
  const [starting, startTransition] = useTransition();
  const [state, action] = useActionState<TwoFactorSetupState, FormData>(
    enableTwoFactor,
    {},
  );
  const current = state.setup ?? setup.setup;

  if (state.backupCodes) return <BackupCodes codes={state.backupCodes} next="/admin" />;
  if (enabled)
    return (
      <div className="flex flex-col gap-5">
        <FormAlert tone="success">Two-factor authentication is already on.</FormAlert>
        <Link href="/admin" className="noble-button-primary h-12 w-full text-base">
          Go to the admin
        </Link>
      </div>
    );

  if (!current)
    return (
      <div className="flex flex-col gap-5">
        {setup.error && <FormAlert>{setup.error}</FormAlert>}
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-noble-muted">
          <li>Install an authenticator app, such as Google Authenticator, Microsoft Authenticator or 1Password.</li>
          <li>Scan the code we show you, then type the 6-digit code it gives.</li>
          <li>Save your backup codes somewhere safe.</li>
        </ol>
        <button
          type="button"
          disabled={starting}
          onClick={() => startTransition(async () => setSetup(await startTwoFactor()))}
          className="noble-button-primary h-12 w-full text-base disabled:opacity-70"
        >
          {starting ? 'Preparing…' : 'Start'}
        </button>
      </div>
    );

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-noble-line bg-white p-5">
        <div
          role="img"
          aria-label="QR code for your authenticator app"
          className="size-52 [&_svg]:size-full"
          dangerouslySetInnerHTML={{ __html: current.qr }}
        />
        <details className="w-full text-sm text-noble-muted">
          <summary className="cursor-pointer font-semibold text-noble">Can’t scan? Type this key</summary>
          <p className="mt-2 break-all rounded-lg bg-noble-pale px-3 py-2 font-mono text-noble-ink">
            {current.secret.match(/.{1,4}/g)?.join(' ')}
          </p>
        </details>
      </div>
      <Field
        label="6-digit code from the app"
        name="code"
        autoComplete="one-time-code"
        inputMode="numeric"
        required
        error={state.fields?.code}
        inputClassName="font-mono text-lg tracking-[0.3em]"
      />
      <SubmitButton pending="Checking…">Turn on two-factor</SubmitButton>
    </form>
  );
}

export function BackupCodes({ codes, next }: { codes: string[]; next?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-5">
      <FormAlert tone="success">
        Two-factor authentication is on. Save these backup codes now — each
        works once if you lose your phone, and you won’t see them again.
      </FormAlert>
      <ul className="grid grid-cols-2 gap-2 rounded-2xl border border-noble-line bg-white p-5 font-mono text-[0.95rem] text-noble-ink">
        {codes.map((code) => (
          <li key={code}>{code.replace(/(.{5})/, '$1-')}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(codes.join('\n'));
          setCopied(true);
        }}
        className="noble-button-quiet h-12 w-full"
      >
        {copied ? 'Copied' : 'Copy the codes'}
      </button>
      {next && (
        <Link href={next} className="noble-button-primary h-12 w-full text-base">
          I’ve saved them — continue
        </Link>
      )}
    </div>
  );
}
