import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/auth-shell';
import { SignInForm } from '@/components/site/auth-forms';
import { isAppFlow, safeNext } from '@/lib/next-path';
import { currentAccount } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; deleted?: string }>;
}) {
  const params = await searchParams;
  const next = params.next ? safeNext(params.next) : undefined;
  const account = await currentAccount().catch(() => null);
  if (account)
    redirect(next ?? (account.role === 'ADMIN' ? '/admin' : '/account'));
  const appFlow = isAppFlow(next);
  const register = `/register${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  return (
    <AuthShell
      title={appFlow ? 'Sign in to the app' : 'Welcome back'}
      intro={
        appFlow
          ? 'Sign in with your Exam Noble account to continue in the app.'
          : 'Sign in to manage your account and Premium.'
      }
      appFlow={appFlow}
      aside={
        <>
          New to Exam Noble?{' '}
          <Link href={register} className="font-semibold text-noble underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm
        next={next}
        notice={
          params.reset
            ? 'Your password has been changed. Sign in with the new one.'
            : undefined
        }
      />
    </AuthShell>
  );
}
