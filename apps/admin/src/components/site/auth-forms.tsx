'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { examNames, examSlugs, type ExamSlug, type PremiumPlanSummary } from '@exam-prep/shared-types';
import {
  forgotPassword,
  register,
  resetPassword,
  signIn,
  type FormState,
} from '@/app/(auth)/actions';
import { cn } from '@/lib/utils';
import { PlanOptions } from '@/components/pay/plan-options';
import { isAppFlow, registrationPlanId } from '@/lib/next-path';
import { Field, FormAlert, SubmitButton } from './form';

const examDetails: Record<ExamSlug, string> = {
  'common-entrance': 'Secondary school entrance',
  'junior-waec': 'Junior secondary (BECE)',
  'senior-waec': 'Senior secondary (WASSCE)',
  jamb: 'University admission · Study materials pending',
};

export function SignInForm({
  next,
  notice,
}: {
  next?: string;
  notice?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {notice && <FormAlert tone="success">{notice}</FormAlert>}
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="next" value={next ?? ''} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state.fields?.password}
        hint={
          <Link href={next ? `/forgot-password?next=${encodeURIComponent(next)}` : '/forgot-password'} className="font-semibold text-noble underline-offset-4 hover:underline">
            Forgot your password?
          </Link>
        }
      />
      <SubmitButton pending="Signing in…">Sign in</SubmitButton>
    </form>
  );
}

export function RegisterForm({ next, plans }: { next?: string; plans?: PremiumPlanSummary[] }) {
  const [state, action] = useActionState<FormState, FormData>(register, {});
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
        defaultValue={state.values?.name}
        error={state.fields?.name}
        hint="Friends see this in challenges."
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        error={state.fields?.password}
        hint="At least 10 characters."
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
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-noble-line bg-noble-paper px-4 py-3 transition-colors has-[:checked]:border-noble has-[:checked]:bg-noble-pale has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-noble/15"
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
              <span className="font-semibold text-noble-ink">{examNames[slug]}</span>
              <span className="text-sm text-noble-muted">{examDetails[slug]}</span>
            </span>
          </label>
        ))}
        {state.fields?.exam && (
          <p className="text-sm text-[#A3361F]">Choose your exam</p>
        )}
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
      {state.fields?.terms && (
        <p className="-mt-3 text-sm text-[#A3361F]">{state.fields.terms}</p>
      )}
      <SubmitButton pending="Creating your account…">Create my account</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(
    forgotPassword,
    {},
  );
  if (state.done)
    return (
      <FormAlert tone="success">
        If an account uses <strong>{state.values?.email}</strong>, we’ve sent it
        a link to choose a new password. It works for one hour. Check your
        spam folder if it doesn’t arrive in a few minutes.
      </FormAlert>
    );
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <SubmitButton pending="Sending…">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(
    resetPassword,
    {},
  );
  return (
    <form action={action} className={cn('flex flex-col gap-5')} noValidate>
      {state.error && (
        <FormAlert>
          {state.error}{' '}
          <Link href="/forgot-password" className="font-semibold underline">Get a new link</Link>
        </FormAlert>
      )}
      <input type="hidden" name="token" value={token} />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        error={state.fields?.password}
        hint="At least 10 characters."
      />
      <Field
        label="Type it again"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        error={state.fields?.confirm}
      />
      <SubmitButton pending="Saving…">Save new password</SubmitButton>
    </form>
  );
}
