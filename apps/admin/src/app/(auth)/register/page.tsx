import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/auth-shell';
import { RegisterForm } from '@/components/site/auth-forms';
import { isAppFlow, safeNext } from '@/lib/next-path';
import { currentAccount } from '@/lib/session';

export const metadata: Metadata = {
  title: 'Create your account',
  description: 'Create a free Exam Noble account for Common Entrance, Junior WAEC or Senior WAEC.',
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next ? safeNext(params.next) : undefined;
  if (await currentAccount().catch(() => null)) redirect(next ?? '/account');
  const appFlow = isAppFlow(next);
  const signIn = `/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  return (
    <AuthShell
      title="Create your account"
      intro="Free to start. It takes about a minute."
      appFlow={appFlow}
      aside={
        <>
          Already have an account?{' '}
          <Link href={signIn} className="font-semibold text-noble underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm next={next} />
    </AuthShell>
  );
}
