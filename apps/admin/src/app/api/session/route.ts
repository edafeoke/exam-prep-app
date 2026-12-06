import { backendRequest, sessionCookie } from '@/lib/api';
import { clearSession } from '@/lib/session';
import { developmentSignInAvailable, openSignInEnabled } from '@/lib/dev-auth';
import type { ApiSuccess, DevSession } from '@exam-prep/shared-types';
import { devSignInSchema } from '@exam-prep/validation';
import { cookies } from 'next/headers';

export async function POST(request: Request) {
  if (!developmentSignInAvailable()) {
    return Response.json(
      { error: { message: 'Development sign-in is unavailable' } },
      { status: 404 },
    );
  }
  const payload = openSignInEnabled()
    ? { token: process.env.DEV_AUTH_TOKEN, role: 'ADMIN' }
    : await request.json().catch(() => null);
  const input = devSignInSchema.safeParse(payload);
  if (!input.success || input.data.role !== 'ADMIN') {
    return Response.json(
      { error: { message: 'Enter a valid development token' } },
      { status: 400 },
    );
  }

  try {
    const upstream = await backendRequest('auth/dev-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input.data),
    });
    if (!upstream.ok) {
      return Response.json(await upstream.json(), { status: upstream.status });
    }
    const { data } = (await upstream.json()) as ApiSuccess<DevSession>;
    (await cookies()).set(sessionCookie, data.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 4 * 60 * 60,
    });
    return Response.json(
      { data: data.user },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return Response.json(
      { error: { message: 'Unable to reach the Exam Noble API' } },
      { status: 503 },
    );
  }
}

export async function DELETE() {
  await clearSession();
  return new Response(null, { status: 204 });
}
