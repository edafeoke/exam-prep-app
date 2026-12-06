import type { ApiFailure, ApiSuccess } from '@exam-prep/shared-types';

/** Calls the public payments API straight from the payer's browser. */
export async function paymentsApi<T>(
  base: string,
  path: string,
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}/payments/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers:
        body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new Error(
      'Could not reach Exam Noble. Check your connection and try again.',
    );
  }
  const payload = (await response.json().catch(() => null)) as
    ApiSuccess<T> | ApiFailure | null;
  if (!response.ok || !payload || !('data' in payload)) {
    throw new Error(
      payload && 'error' in payload
        ? payload.error.message
        : 'Something went wrong. Please try again.',
    );
  }
  return payload.data;
}

export const naira = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 0,
});

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'long' }).format(
    new Date(iso),
  );
}
