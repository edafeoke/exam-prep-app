import type {
  AccountProfile,
  ApiFailure,
  ApiSuccess,
  AuthSession,
} from '@exam-prep/shared-types';
import { cookies } from 'next/headers';
import { backendRequest } from './api';

import { accessCookie, refreshCookie } from './cookies';

export { accessCookie, refreshCookie };

import { sessionCookies } from './session-cookies';

export { sessionCookies };

export async function saveSession(session: AuthSession) {
  const jar = await cookies();
  for (const { name, value, options } of sessionCookies(session))
    jar.set(name, value, options);
}

export async function clearSession() {
  const jar = await cookies();
  const refreshToken = jar.get(refreshCookie)?.value;
  jar.delete(accessCookie);
  jar.delete(refreshCookie);
  if (refreshToken)
    await backendRequest('auth/sign-out', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => {
      // Signing out locally still works if the API can't be reached.
    });
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Calls the API from the server, with the visitor's session if any. */
export async function callApi<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const token = options.auth
    ? (await cookies()).get(accessCookie)?.value
    : undefined;
  if (options.auth && !token) throw new ApiError('Sign in to continue.', 401);
  let response: Response;
  try {
    response = await backendRequest(path, {
      method: options.method ?? (options.body ? 'POST' : 'GET'),
      headers: {
        ...(options.body !== undefined && {
          'Content-Type': 'application/json',
        }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      'We couldn’t reach Exam Noble. Check your connection and try again.',
      503,
    );
  }
  const body = (await response.json().catch(() => null)) as
    ApiSuccess<T> | ApiFailure | null;
  if (!response.ok || !body || !('data' in body)) {
    // Validation failures list what's wrong in `details` ("field: message").
    const details = (body && 'error' in body
      ? (body.error as { details?: unknown }).details
      : undefined) as string[] | undefined;
    const detail = Array.isArray(details) && typeof details[0] === 'string'
      ? details[0].replace(/^[\w.]+: /, '')
      : undefined;
    throw new ApiError(
      detail ??
        (body && 'error' in body
          ? body.error.message
          : 'Something went wrong. Try again.'),
      response.status,
    );
  }
  return body.data;
}

/** The signed-in account, or null for visitors and ended sessions. */
export async function currentAccount() {
  if (!(await cookies()).has(accessCookie)) return null;
  try {
    return await callApi<AccountProfile>('auth/me', { auth: true });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
