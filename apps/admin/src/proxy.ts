import type { ApiSuccess, AuthSession } from '@exam-prep/shared-types';
import { NextResponse, type NextRequest } from 'next/server';
import { backendRequest } from './lib/api';
import { accessCookie, refreshCookie } from './lib/cookies';
import { sessionCookies } from './lib/session-cookies';

/**
 * Keeps website sessions alive: when the short access token has expired but
 * the refresh token is still there, swap it for a new pair before the page
 * or API route runs. The page then sees a fresh access token.
 */
export async function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get(refreshCookie)?.value;
  if (request.cookies.has(accessCookie) || !refreshToken)
    return NextResponse.next();

  let session: AuthSession | null = null;
  try {
    const upstream = await backendRequest('auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (upstream.ok)
      session = ((await upstream.json()) as ApiSuccess<AuthSession>).data;
  } catch {
    // The API is unreachable: leave the cookies for the next attempt.
    return NextResponse.next();
  }

  if (!session) {
    // The session ended (expired, signed out elsewhere, or replayed).
    const response = NextResponse.next();
    response.cookies.delete(refreshCookie);
    return response;
  }

  const cookies = sessionCookies(session);
  for (const { name, value } of cookies) request.cookies.set(name, value);
  const response = NextResponse.next({ request });
  for (const { name, value, options } of cookies)
    response.cookies.set(name, value, options);
  return response;
}

export const config = {
  // Pages and API routes that use the session; not static files.
  matcher: [
    '/account/:path*',
    '/admin/:path*',
    '/pay/:path*',
    '/oauth/:path*',
    '/sign-in/:path*',
    '/register/:path*',
    '/auth/:path*',
    '/api/:path*',
  ],
};
