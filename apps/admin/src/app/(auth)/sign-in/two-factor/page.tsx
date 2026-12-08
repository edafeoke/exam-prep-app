import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { TwoFactorCodeForm } from '@/components/site/admin-access-forms';
import { AuthShell } from '@/components/site/auth-shell';
import { safeNext } from '@/lib/next-path';
import { twoFactorCookie } from '@/lib/sign-in-steps';

export const metadata: Metadata = { title: 'Two-factor code', robots: { index: false } };

export default async function TwoFactorPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next ? safeNext(params.next) : undefined;
  if (!(await cookies()).has(twoFactorCookie))
    redirect(`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  return (
    <AuthShell
      title="Enter your code"
      intro="Open your authenticator app and type the 6-digit code for Exam Noble."
    >
      <TwoFactorCodeForm next={next} />
    </AuthShell>
  );
}
