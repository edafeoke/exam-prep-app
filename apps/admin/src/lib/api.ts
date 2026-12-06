import { apiBaseUrl } from '@exam-prep/config';
import type { ApiFailure, ApiSuccess } from '@exam-prep/shared-types';

// The admin API routes forward the website session's access token.
export { accessCookie as sessionCookie } from './cookies';

export function backendRequest(path: string, options?: RequestInit) {
  const base = apiBaseUrl(process.env.API_INTERNAL_URL, 'API_INTERNAL_URL');
  return fetch(`${base}/${path}`, {
    ...options,
    cache: 'no-store',
    signal: AbortSignal.timeout(7000),
  });
}

export async function proxyApi(path: string, options?: RequestInit) {
  try {
    const upstream = await backendRequest(path, options);
    return Response.json(await upstream.json(), {
      status: upstream.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return Response.json(
      {
        error: {
          code: 'API_UNAVAILABLE',
          message: 'Unable to reach the Exam Noble API',
        },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

export async function readAdminApi<T>(
  route: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`/api/${route}`, options);
  const body = (await response.json()) as ApiSuccess<T> | ApiFailure;
  if (!response.ok || !('data' in body)) {
    throw new Error(
      'error' in body
        ? body.error.message
        : 'The request could not be completed',
    );
  }
  return body.data;
}
