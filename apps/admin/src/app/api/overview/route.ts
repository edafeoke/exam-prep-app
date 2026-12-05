import { proxyApi, sessionCookie } from '@/lib/api';
import { cookies } from 'next/headers';

export async function GET() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) {
    return Response.json(
      { error: { message: 'Sign in required' } },
      { status: 401 },
    );
  }
  return proxyApi('admin/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });
}
