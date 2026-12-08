import type { AuthSession, SessionUser } from '@exam-prep/shared-types';
import { appSignInClient } from '@exam-prep/shared-types';

/**
 * Signing in happens on the website, in the system's secure sign-in browser
 * (OAuth 2 authorisation code with PKCE). The app never sees the password,
 * and the code that comes back is useless without the verifier kept here.
 *
 * Pure helpers only, so they can be tested without a device.
 */

export const appRedirectUri = 'examnoble://auth';

/** What the app keeps in SecureStore. */
export interface StoredSession {
  accessToken: string;
  /** Epoch ms when the access token stops working. */
  accessExpiresAt: number;
  refreshToken: string;
  refreshExpiresAt: number;
  user: SessionUser;
}

export function base64Url(bytes: Uint8Array) {
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index]!;
    const b = bytes[index + 1];
    const c = bytes[index + 2];
    output += alphabet[a >> 2];
    output += alphabet[((a & 3) << 4) | ((b ?? 0) >> 4)];
    if (b !== undefined) output += alphabet[((b & 15) << 2) | ((c ?? 0) >> 6)];
    if (c !== undefined) output += alphabet[c & 63];
  }
  return output;
}

/** Standard base64 (as expo-crypto returns digests) to base64url. */
export function toBase64Url(base64: string) {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export type SignInMode = 'sign-in' | 'register';

/**
 * The page the sign-in browser opens. "Create account" goes to the
 * registration page first, which then continues to the same authorisation.
 */
export function signInUrl({
  website,
  challenge,
  state,
  mode,
}: {
  website: string;
  challenge: string;
  state: string;
  mode: SignInMode;
}) {
  const base = website.replace(/\/$/, '');
  const authorize = `/oauth/authorize?${new URLSearchParams({
    client_id: appSignInClient.clientId,
    redirect_uri: appRedirectUri,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
  })}`;
  return mode === 'register'
    ? `${base}/register?next=${encodeURIComponent(authorize)}`
    : `${base}${authorize}`;
}

export type SignInReturn =
  | { kind: 'code'; code: string }
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string };

/** Reads the address the website sent the browser back to. */
export function readSignInReturn(
  url: string,
  expectedState: string,
): SignInReturn {
  const query = url.includes('?') ? url.slice(url.indexOf('?') + 1) : '';
  const params = new URLSearchParams(query.split('#')[0]);
  if (params.get('state') !== expectedState)
    return { kind: 'error', message: 'Sign-in was interrupted. Try again.' };
  if (params.get('error') === 'access_denied') return { kind: 'cancelled' };
  const code = params.get('code');
  if (!code)
    return { kind: 'error', message: 'Sign-in didn’t finish. Try again.' };
  return { kind: 'code', code };
}

export function toStoredSession(
  session: AuthSession,
  now = Date.now(),
): StoredSession {
  return {
    accessToken: session.accessToken,
    accessExpiresAt: now + session.accessTokenExpiresIn * 1000,
    refreshToken: session.refreshToken,
    refreshExpiresAt: Date.parse(session.refreshTokenExpiresAt),
    user: session.user,
  };
}

/** Refresh a minute early, so a request never carries an expired token. */
export function needsRefresh(session: StoredSession, now = Date.now()) {
  return session.accessExpiresAt - now < 60_000;
}

export function refreshDelay(session: StoredSession, now = Date.now()) {
  return Math.max(0, session.accessExpiresAt - now - 60_000);
}

/** Sessions saved by older versions (no refresh token) must sign in again. */
export function isStoredSession(value: unknown): value is StoredSession {
  if (!value || typeof value !== 'object') return false;
  const session = value as Partial<StoredSession>;
  return (
    typeof session.accessToken === 'string' &&
    typeof session.refreshToken === 'string' &&
    typeof session.accessExpiresAt === 'number' &&
    typeof session.refreshExpiresAt === 'number' &&
    typeof session.user?.id === 'string'
  );
}
