import type { SignInResult } from '@exam-prep/shared-types';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { safeNext } from './next-path';
import { saveSession } from './session';

/** Password accepted, waiting for the admin's two-factor code. */
export const twoFactorCookie = 'en_2fa';
/** A Google account we don't know yet, until the person finishes signing up. */
export const googleTicketCookie = 'en_google_ticket';
/** State, nonce and PKCE verifier while the person is at Google. */
export const googleFlowCookie = 'en_google_flow';

const secure = process.env.NODE_ENV === 'production';

export function stepCookie(maxAge: number) {
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge };
}

/**
 * Carries on after a password or Google sign-in: saves the session, or asks
 * for the two-factor code, or sends a new Google user to finish signing up.
 */
export async function continueSignIn(
  result: SignInResult,
  next: unknown,
  options: { newAccountPath?: string } = {},
): Promise<never> {
  const jar = await cookies();
  const nextPath = typeof next === 'string' && next ? safeNext(next) : '';
  const carry = nextPath ? `?next=${encodeURIComponent(nextPath)}` : '';
  if (result.kind === 'two-factor') {
    jar.set(twoFactorCookie, result.challenge, stepCookie(5 * 60));
    redirect(`/sign-in/two-factor${carry}`);
  }
  if (result.kind === 'new-account') {
    jar.set(googleTicketCookie, result.ticket, stepCookie(15 * 60));
    redirect(options.newAccountPath ?? `/register/google${carry}`);
  }
  // The session fields sit beside `kind`; the cookies only use those fields.
  await saveSession(result);
  jar.delete(twoFactorCookie);
  jar.delete(googleTicketCookie);
  if (result.user.role === 'ADMIN') {
    // Administrators can't use the admin until two-factor is set up.
    redirect(result.user.twoFactor ? safeNext(next, '/admin') : '/admin/two-factor');
  }
  redirect(safeNext(next, '/account'));
}

/** The name and email inside a Google ticket, for display only. */
export function readTicket(ticket: string | undefined) {
  try {
    const payload = ticket?.split('.')[1];
    if (!payload) return null;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: unknown;
      name?: unknown;
    };
    return {
      email: typeof claims.email === 'string' ? claims.email : '',
      name: typeof claims.name === 'string' ? claims.name : '',
    };
  } catch {
    return null;
  }
}
