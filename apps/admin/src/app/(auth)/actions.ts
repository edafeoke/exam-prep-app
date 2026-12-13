'use server';

import type {
  AuthSession,
  SignInResult,
  TwoFactorEnabled,
  TwoFactorSetup,
} from '@exam-prep/shared-types';
import {
  accountDeletionSchema,
  accountRegistrationSchema,
  accountSignInSchema,
  adminInviteAcceptSchema,
  adminSetupSchema,
  emailOnlySchema,
  googleRegistrationSchema,
  passwordResetSchema,
  twoFactorCodeSchema,
} from '@exam-prep/validation';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import type { z } from 'zod';
import { afterRegistration, safeNext } from '@/lib/next-path';
import {
  continueSignIn,
  googleTicketCookie,
  twoFactorCookie,
} from '@/lib/sign-in-steps';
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
  /** The sign-in step ran out; start again. */
  expired?: boolean;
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
  let result: SignInResult;
  try {
    result = await callApi<SignInResult>('auth/sign-in', { body: input.data });
  } catch (error) {
    return { error: message(error), values };
  }
  return continueSignIn(result, form.get('next'));
}

/** Second step for administrators: the authenticator or a backup code. */
export async function verifyTwoFactor(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const challenge = (await cookies()).get(twoFactorCookie)?.value;
  if (!challenge)
    return { error: 'This sign-in has expired. Sign in again.', expired: true };
  const input = twoFactorCodeSchema.safeParse({ code: text(form, 'code') });
  if (!input.success) return { fields: fieldErrors(input.error) };
  let result: SignInResult;
  try {
    result = await callApi<SignInResult>('auth/2fa/verify', {
      body: { challenge, code: input.data.code },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && /expired/i.test(error.message)) {
      (await cookies()).delete(twoFactorCookie);
      return { error: message(error), expired: true };
    }
    return { error: message(error) };
  }
  return continueSignIn(result, form.get('next'));
}

/** The first administrator, while there is none. */
export async function setUpFirstAdmin(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const values = { name: text(form, 'name'), email: text(form, 'email') };
  const password = String(form.get('password') ?? '');
  if (password !== String(form.get('confirm') ?? ''))
    return { fields: { confirm: 'The passwords don’t match' }, values };
  const input = adminSetupSchema.safeParse({ ...values, password });
  if (!input.success) return { fields: fieldErrors(input.error), values };
  let result: SignInResult;
  try {
    result = await callApi<SignInResult>('auth/admin-setup', { body: input.data });
  } catch (error) {
    return { error: message(error), values };
  }
  return continueSignIn(result, '/admin');
}

/** Accepts an admin invitation with a password or the Google account. */
export async function acceptAdminInvite(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const values = { name: text(form, 'name') };
  const withGoogle = form.get('method') === 'google';
  const ticket = withGoogle
    ? (await cookies()).get(googleTicketCookie)?.value
    : undefined;
  if (withGoogle && !ticket)
    return { error: 'Your Google sign-in has expired. Continue with Google again.', values };
  const password = withGoogle ? undefined : String(form.get('password') ?? '');
  if (!withGoogle && password !== String(form.get('confirm') ?? ''))
    return { fields: { confirm: 'The passwords don’t match' }, values };
  const input = adminInviteAcceptSchema.safeParse({
    token: text(form, 'token'),
    name: values.name,
    ...(password !== undefined ? { password } : { ticket }),
  });
  if (!input.success) return { fields: fieldErrors(input.error), values };
  let result: SignInResult;
  try {
    result = await callApi<SignInResult>('auth/admin-invites/accept', {
      body: input.data,
    });
  } catch (error) {
    return { error: message(error), values };
  }
  return continueSignIn(result, '/admin');
}

/** Finishes a student account started with Google: name and exam. */
export async function registerWithGoogle(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const details = { name: text(form, 'name'), exam: text(form, 'exam') };
  const plan = form.has('plan') ? text(form, 'plan') : undefined;
  const values = { ...details, ...(plan !== undefined && { plan }) };
  const ticket = (await cookies()).get(googleTicketCookie)?.value;
  if (!ticket)
    return { error: 'Your Google sign-in has expired. Continue with Google again.', values };
  if (form.get('terms') !== 'on')
    return {
      fields: { terms: 'Agree to the terms to create your account' },
      values,
    };
  const input = googleRegistrationSchema.safeParse({ ticket, ...details });
  if (!input.success) return { fields: fieldErrors(input.error), values };
  let result: SignInResult;
  try {
    result = await callApi<SignInResult>('auth/google/register', {
      body: input.data,
    });
  } catch (error) {
    return { error: message(error), values };
  }
  return continueSignIn(result, afterRegistration(form.get('next'), plan));
}

export type TwoFactorSetupState = FormState & {
  setup?: TwoFactorSetup & { qr: string };
  backupCodes?: string[];
};

/** Makes a new authenticator secret and its QR code. */
export async function startTwoFactor(): Promise<TwoFactorSetupState> {
  try {
    const setup = await callApi<TwoFactorSetup>('auth/2fa/setup', {
      method: 'POST',
      auth: true,
    });
    const qr = await QRCode.toString(setup.uri, {
      type: 'svg',
      margin: 1,
      color: { dark: '#183025', light: '#FFFFFF' },
    });
    return { setup: { ...setup, qr } };
  } catch (error) {
    return { error: message(error) };
  }
}

/** Turns two-factor on with the first code, and shows the backup codes. */
export async function enableTwoFactor(
  previous: TwoFactorSetupState,
  form: FormData,
): Promise<TwoFactorSetupState> {
  const input = twoFactorCodeSchema.safeParse({ code: text(form, 'code') });
  if (!input.success)
    return { ...previous, error: undefined, fields: fieldErrors(input.error) };
  try {
    const result = await callApi<TwoFactorEnabled>('auth/2fa/enable', {
      body: input.data,
      auth: true,
    });
    // Other sign-ins ended; this browser continues with a two-factor session.
    await saveSession(result.session);
    return { backupCodes: result.backupCodes };
  } catch (error) {
    return { ...previous, fields: undefined, error: message(error) };
  }
}

export async function register(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const plan = form.has('plan') ? text(form, 'plan') : undefined;
  const values = {
    name: text(form, 'name'),
    email: text(form, 'email'),
    exam: text(form, 'exam'),
    ...(plan !== undefined && { plan }),
  };
  if (form.get('terms') !== 'on')
    return {
      fields: { terms: 'Agree to the terms to create your account' },
      values,
    };
  const input = accountRegistrationSchema.safeParse({
    name: values.name,
    email: values.email,
    exam: values.exam,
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
  redirect(afterRegistration(form.get('next'), plan));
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
  // Accounts made with Google have no password; typing DELETE confirms.
  const password = form.has('password')
    ? String(form.get('password') ?? '')
    : undefined;
  const input = accountDeletionSchema.safeParse(
    password === undefined ? { confirm: 'DELETE' } : { password },
  );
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
