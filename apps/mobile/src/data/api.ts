import { apiBaseUrl } from '@exam-prep/config';
import type { ApiFailure, ApiSuccess } from '@exam-prep/shared-types';

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const base = apiBaseUrl(
    process.env.EXPO_PUBLIC_API_URL,
    'EXPO_PUBLIC_API_URL',
  );
  const request = new AbortController();
  // Hosted demo APIs can take several seconds to start after being idle.
  const timeout = setTimeout(() => request.abort(), 15_000);
  try {
    const response = await fetch(`${base}/${path}`, {
      ...options,
      signal: request.signal,
    });
    const body = (await response.json()) as ApiSuccess<T> | ApiFailure;
    if (!response.ok || !('data' in body)) {
      throw new Error(
        'error' in body
          ? body.error.message
          : 'The API request could not be completed',
      );
    }
    return body.data;
  } finally {
    clearTimeout(timeout);
  }
}
