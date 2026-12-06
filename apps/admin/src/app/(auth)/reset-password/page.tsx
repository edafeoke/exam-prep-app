import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/site/auth-shell';
import { ResetPasswordForm } from '@/components/site/auth-forms';
import { FormAlert } from '@/components/site/form';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false } };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthShell
      title="Choose a new password"
      intro="You’ll be signed out everywhere else, for safety."
    >
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <FormAlert>
          This link is incomplete.{' '}
          <Link href="/forgot-password" className="font-semibold underline">
            Ask for a new one
          </Link>
          .
        </FormAlert>
      )}
    </AuthShell>
  );
}
