import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  examNames,
  examSlugs,
  type SignInProviders,
} from '@exam-prep/shared-types';
import { GoogleButton, OrDivider } from '@/components/site/admin-access-forms';
import { AuthShell } from '@/components/site/auth-shell';
import { RegisterForm } from '@/components/site/auth-forms';
import { isAppFlow, safeNext } from '@/lib/next-path';
import { loadPlans } from '@/lib/plans';
import { callApi, currentAccount } from '@/lib/session';

export const metadata: Metadata = {
  title: 'Create your account',
  description: `Choose your exam when you create a free Exam Noble account. Available exams include ${examSlugs.map((slug) => examNames[slug]).join(', ')}.`,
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
  // Not inside the app's sign-in browser (see the sign-in page).
  const [providers, plans] = appFlow
    ? [{ google: null }, null]
    : await Promise.all([
        callApi<SignInProviders>('auth/providers').catch(() => ({ google: null })),
        loadPlans(),
      ]);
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
      {providers.google && (
        <>
          <GoogleButton
            href={`/auth/google/start${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          />
          <OrDivider />
        </>
      )}
      <RegisterForm next={next} plans={plans ?? undefined} />
    </AuthShell>
  );
}
