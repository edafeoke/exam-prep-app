import type { AuthSession } from '@exam-prep/shared-types';
import { accessCookie, refreshCookie } from './cookies';

const secure = process.env.NODE_ENV === 'production';

/** The two session cookies, as httpOnly cookies the browser can't read. */
export function sessionCookies(session: AuthSession) {
  return [
    {
      name: accessCookie,
      value: session.accessToken,
      options: {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure,
        path: '/',
        // A little shorter than the token, so the proxy refreshes in time.
        maxAge: Math.max(60, session.accessTokenExpiresIn - 30),
      },
    },
    {
      name: refreshCookie,
      value: session.refreshToken,
      options: {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure,
        path: '/',
        expires: new Date(session.refreshTokenExpiresAt),
      },
    },
  ];
}
