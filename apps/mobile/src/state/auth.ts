import type {
  AuthSession,
  ApiFailure,
  ApiSuccess,
} from '@exam-prep/shared-types';
import { apiBaseUrl } from '@exam-prep/config';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { appSignInClient } from '@exam-prep/shared-types';
import {
  appRedirectUri,
  base64Url,
  readSignInReturn,
  signInUrl,
  toBase64Url,
  toStoredSession,
  type SignInMode,
  type StoredSession,
} from '../data/web-auth';

const deviceSecretKey = 'exam-prep.student.device';

async function deviceSecret() {
  const saved = await SecureStore.getItemAsync(deviceSecretKey);
  if (saved) return saved;
  const secret = base64Url(Crypto.getRandomBytes(32));
  await SecureStore.setItemAsync(deviceSecretKey, secret, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  return secret;
}

/** The website the sign-in browser opens. */
export function websiteUrl() {
  const url = process.env.EXPO_PUBLIC_WEBSITE_URL?.trim();
  if (!url) throw new Error('EXPO_PUBLIC_WEBSITE_URL is not set');
  return url.replace(/\/$/, '');
}

/** fetch with a 15-second limit (AbortSignal.timeout isn't in every runtime). */
async function timedFetch(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function authRequest<T>(path: string, body: object): Promise<T> {
  const base = apiBaseUrl(
    process.env.EXPO_PUBLIC_API_URL,
    'EXPO_PUBLIC_API_URL',
  );
  let response: Response;
  try {
    response = await timedFetch(`${base}/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthRequestError(
      'Could not reach Exam Noble. Check your connection and try again.',
      0,
    );
  }
  const payload = (await response.json().catch(() => null)) as
    ApiSuccess<T> | ApiFailure | null;
  if (!response.ok || !payload || !('data' in payload))
    throw new AuthRequestError(
      payload && 'error' in payload
        ? payload.error.message
        : 'Sign-in failed. Try again.',
      response.status,
    );
  return payload.data;
}

/**
 * Opens the website's sign-in (or registration) page in the secure
 * sign-in browser and returns a session, or null if the student closed it.
 */
export async function signInWithWebsite(
  mode: SignInMode,
): Promise<StoredSession | null> {
  const verifier = base64Url(Crypto.getRandomBytes(32));
  const state = base64Url(Crypto.getRandomBytes(16));
  const challenge = toBase64Url(
    await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      verifier,
      {
        encoding: Crypto.CryptoEncoding.BASE64,
      },
    ),
  );
  const result = await WebBrowser.openAuthSessionAsync(
    signInUrl({ website: websiteUrl(), challenge, state, mode }),
    appRedirectUri,
    // A private session would ask for the password every time; sharing the
    // browser's cookies lets someone already signed in on the web just
    // confirm.
    { preferEphemeralSession: false },
  );
  if (result.type !== 'success') return null;
  const answer = readSignInReturn(result.url, state);
  if (answer.kind === 'cancelled') return null;
  if (answer.kind === 'error') throw new Error(answer.message);
  const session = await authRequest<AuthSession>('token', {
    grantType: 'authorization_code',
    clientId: appSignInClient.clientId,
    redirectUri: appRedirectUri,
    code: answer.code,
    codeVerifier: verifier,
    deviceSecret: await deviceSecret(),
  });
  if (session.user.role !== 'STUDENT')
    throw new Error('Sign in with a student account.');
  return toStoredSession(session);
}

let inFlight: Promise<StoredSession | null> | null = null;

/**
 * Swaps the refresh token for new tokens. Returns null when the session has
 * ended (signed out elsewhere, password reset, account deleted); throws when
 * offline, so the student stays signed in until the server can answer.
 * Concurrent callers share one request: a refresh token works only once.
 */
export function refreshSession(session: StoredSession) {
  inFlight ??= deviceSecret()
    .then((secret) => authRequest<AuthSession>('refresh', {
      refreshToken: session.refreshToken,
      deviceSecret: secret,
    }))
    .then((next) => toStoredSession(next))
    .catch((error: unknown) => {
      if (error instanceof AuthRequestError && error.status === 401)
        return null;
      throw error;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Ends this device's session on the server; local sign-out never waits on it. */
export async function signOutOnServer(session: StoredSession) {
  await authRequest('sign-out', { refreshToken: session.refreshToken }).catch(
    () => {},
  );
}

/** Deletes the account permanently. The password is checked by the server. */
export async function deleteAccount(session: StoredSession, password: string) {
  const base = apiBaseUrl(
    process.env.EXPO_PUBLIC_API_URL,
    'EXPO_PUBLIC_API_URL',
  );
  let response: Response;
  try {
    response = await timedFetch(`${base}/auth/me/delete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.accessToken}`,
      },
      // Accounts made with Google have no password; the confirmation in the
      // app stands in for it (the server still checks a password if one exists).
      body: JSON.stringify({ password, confirm: 'DELETE' }),
    });
  } catch {
    throw new Error(
      'Could not reach Exam Noble. Check your connection and try again.',
    );
  }
  if (!response.ok) {
    const payload = (await response
      .json()
      .catch(() => null)) as ApiFailure | null;
    throw new Error(
      payload?.error.message ?? 'Could not delete the account. Try again.',
    );
  }
}
