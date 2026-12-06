'use server';

import type { AuthSession } from '@exam-prep/shared-types';
import {
  accountDeletionSchema,
  accountRegistrationSchema,
  accountSignInSchema,
  emailOnlySchema,
  passwordResetSchema,
} from '@exam-prep/validation';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import { safeNext } from '@/lib/next-path';
import {
  ApiError,
  callApi,
  clearSession,
  currentAccount,
  saveSession,
} from '@/lib/session';

export type FormState = {
  error?: string;
  fields?: Record<string, string>;
  done?: boolean;
  /** Echoed back so the form keeps what the person typed. */
  values?: Record<string, string>;
};

function fieldErrors(error: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    fields[key] ??= issue.message;
  }
  return fields;
}

function message(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : 'Something went wrong. Try again.';
}

const text = (form: FormData, name: string) =>
  String(form.get(name) ?? '').trim();

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const values = { email: text(form, 'email') };
  const input = accountSignInSchema.safeParse({
    email: values.email,
    password: String(form.get('password') ?? ''),
  });
  if (!input.success) return { fields: fieldErrors(input.error), values };
  let session: AuthSession;
  try {
    session = await callApi<AuthSession>('auth/sign-in', { body: input.data });
  } catch (error) {
    return { error: message(error), values };
  }
  await saveSession(session);
  const fallback = session.user.role === 'ADMIN' ? '/admin' : '/account';
  redirect(safeNext(form.get('next'), fallback));
}

export async function register(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const values = {
    name: text(form, 'name'),
    email: text(form, 'email'),
    exam: text(form, 'exam'),
  };
  if (form.get('terms') !== 'on')
    return {
      fields: { terms: 'Agree to the terms to create your account' },
      values,
    };
  const input = accountRegistrationSchema.safeParse({
    ...values,
    password: String(form.get('password') ?? ''),
  });
  if (!input.success) return { fields: fieldErrors(input.error), values };
  let session: AuthSession;
  try {
    session = await callApi<AuthSession>('auth/register', { body: input.data });
  } catch (error) {
    return { error: message(error), values };
  }
  await saveSession(session);
  redirect(safeNext(form.get('next'), '/account?welcome=1'));
}

export async function forgotPassword(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const values = { email: text(form, 'email') };
  const input = emailOnlySchema.safeParse(values);
  if (!input.success) return { fields: fieldErrors(input.error), values };
  try {
    await callApi('auth/password/forgot', { body: input.data });
  } catch (error) {
    return { error: message(error), values };
  }
  return { done: true, values };
}

export async function resetPassword(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const password = String(form.get('password') ?? '');
  if (password !== String(form.get('confirm') ?? ''))
    return { fields: { confirm: 'The passwords don’t match' } };
  const input = passwordResetSchema.safeParse({
    token: text(form, 'token'),
    password,
  });
  if (!input.success) return { fields: fieldErrors(input.error) };
  try {
    await callApi('auth/password/reset', { body: input.data });
  } catch (error) {
    return { error: message(error) };
  }
  // Every session was ended by the reset; start fresh.
  await clearSession();
  redirect('/sign-in?reset=1');
}

export async function signOut(form?: FormData) {
  await clearSession();
  redirect(safeNext(form?.get('next'), '/'));
}

export async function resendVerification(): Promise<FormState> {
  try {
    const result = await callApi<{ sent: boolean }>(
      'auth/verify-email/resend',
      { method: 'POST', auth: true },
    );
    return result.sent
      ? { done: true }
      : { error: 'Your email is already confirmed.' };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function deleteAccount(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  if (text(form, 'confirm').toUpperCase() !== 'DELETE')
    return { fields: { confirm: 'Type DELETE to confirm' } };
  const input = accountDeletionSchema.safeParse({
    password: String(form.get('password') ?? ''),
  });
  if (!input.success) return { fields: fieldErrors(input.error) };
  try {
    await callApi('auth/me/delete', { body: input.data, auth: true });
  } catch (error) {
    return { error: message(error) };
  }
  await clearSession();
  redirect('/?deleted=1');
}

/**
 * Hands this website sign-in to the app: asks the API for a one-time code
 * bound to the app's PKCE challenge and returns the app address to open.
 */
export async function authorizeApp(
  _: FormState & { url?: string },
  form: FormData,
): Promise<FormState & { url?: string }> {
  const account = await currentAccount();
  if (!account) return { error: 'Your session has ended. Sign in again.' };
  const redirectUri = text(form, 'redirectUri');
  const state = text(form, 'state');
  try {
    const { code } = await callApi<{ code: string }>('auth/authorize', {
      auth: true,
      body: {
        clientId: text(form, 'clientId'),
        redirectUri,
        codeChallenge: text(form, 'codeChallenge'),
        codeChallengeMethod: 'S256',
      },
    });
    const url = new URL(redirectUri);
    url.searchParams.set('code', code);
    if (state) url.searchParams.set('state', state);
    return { url: url.toString() };
  } catch (error) {
    return { error: message(error) };
  }
}
