import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { SignInProviders } from '@exam-prep/shared-types';
import { GoogleButton, OrDivider } from '@/components/site/admin-access-forms';
import { AuthShell } from '@/components/site/auth-shell';
import { googleProblems } from '@/lib/google-problems';
import { SignInForm } from '@/components/site/auth-forms';
import { isAppFlow, safeNext } from '@/lib/next-path';
import { callApi, currentAccount } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    reset?: string;
    deleted?: string;
    google?: string;
  }>;
}) {
  const params = await searchParams;
  const next = params.next ? safeNext(params.next) : undefined;
  const account = await currentAccount().catch(() => null);
  if (account)
    redirect(next ?? (account.role === 'ADMIN' ? '/admin' : '/account'));
  const appFlow = isAppFlow(next);
  // Google isn't offered inside the app's sign-in browser: Apple then
  // requires Sign in with Apple as well (App Review 4.8).
  const providers = appFlow
    ? { google: null }
    : await callApi<SignInProviders>('auth/providers').catch(() => ({ google: null }));
  const googleHref = `/auth/google/start${next ? `?next=${encodeURIComponent(next)}` : ''}`;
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
      {params.google && googleProblems[params.google] && (
        <p role="alert" className="mb-5 rounded-xl border border-[#EBC3B8] bg-[#FBE9E4] px-4 py-3 text-[0.95rem] text-[#7D2A17]">
          {googleProblems[params.google]}
        </p>
      )}
      {providers.google && (
        <>
          <GoogleButton href={googleHref} />
          <OrDivider />
        </>
      )}
      <SignInForm
        next={next}
        notice={
          params.reset
            ? 'Your password has been changed. Sign in with the new one.'
            : undefined
        }
      />
      {appFlow && (
        <p className="mt-5 text-sm text-noble-muted">
          Signed up with Google? Use “Forgot your password?” to add a password
          for the app.
        </p>
      )}
    </AuthShell>
  );
}
