import { redirect } from 'next/navigation';
import { clearSession } from '@/lib/session';

/** Ends a session that didn't pass two-factor and asks to sign in again. */
export async function GET() {
  await clearSession();
  redirect('/sign-in?next=/admin');
}
