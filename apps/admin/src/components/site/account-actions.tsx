'use client';

import { useActionState, useState } from 'react';
import {
  deleteAccount,
  resendVerification,
  type FormState,
} from '@/app/(auth)/actions';
import { Field, FormAlert, SubmitButton } from './form';

export function ResendVerification() {
  const [state, action] = useActionState<FormState, FormData>(
    () => resendVerification(),
    {},
  );
  if (state.done)
    return <p className="text-sm font-semibold text-noble">New link sent. Check your inbox.</p>;
  return (
    <form action={action} className="flex flex-col gap-2">
      {state.error && <p className="text-sm text-[#A3361F]">{state.error}</p>}
      <SubmitButton pending="Sending…" tone="quiet" className="h-10 w-auto px-4 text-sm">
        Send a new link
      </SubmitButton>
    </form>
  );
}

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(code).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        })
      }
      className="noble-button-quiet h-9 px-3 text-sm"
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

export function DeleteAccount({ hasPassword = true }: { hasPassword?: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(deleteAccount, {});
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-semibold text-[#A3361F] underline underline-offset-4"
      >
        Delete my account
      </button>
    );
  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border border-[#E8C4BA] bg-[#FBF1EE] p-5">
      <p className="text-[0.95rem] text-noble-ink">
        This permanently removes your name, email and progress and signs you
        out on every device. Payment records are kept for accounting, without
        your details. Any Premium time left is lost.
      </p>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <Field
        label="Type DELETE to confirm"
        name="confirm"
        autoComplete="off"
        required
        error={state.fields?.confirm}
      />
      {hasPassword && (
        <Field
          label="Your password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={state.fields?.password}
        />
      )}
      <div className="flex flex-wrap gap-3">
        <SubmitButton pending="Deleting…" tone="danger" className="w-auto px-5">
          Delete permanently
        </SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="noble-button-quiet h-12 px-5">
          Keep my account
        </button>
      </div>
    </form>
  );
}
