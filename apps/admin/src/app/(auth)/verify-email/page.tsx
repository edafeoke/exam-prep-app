import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/site/auth-shell';
import { FormAlert } from '@/components/site/form';
import { ApiError, callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Confirm your email', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  let problem: string | null = token ? null : 'This link is incomplete.';
  if (token) {
    try {
      await callApi('auth/verify-email', { body: { token } });
    } catch (error) {
      problem =
        error instanceof ApiError
          ? error.message
          : 'We couldn’t confirm your email. Try again.';
    }
  }
  return (
    <AuthShell
      title={problem ? 'That link didn’t work' : 'Email confirmed'}
      intro={
        problem
          ? undefined
          : 'Thanks — your email is confirmed. You can now reset your password with it if you ever need to.'
      }
    >
      {problem ? (
        <FormAlert>
          {problem} You can get a fresh one with <strong>Send a new link</strong> on your
          account page.
        </FormAlert>
      ) : null}
      <Link href="/account" className="noble-button-primary mt-2 h-12 w-full text-base">
        Go to my account
      </Link>
    </AuthShell>
  );
}
