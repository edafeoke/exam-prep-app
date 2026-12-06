import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/site/auth-shell';
import { ForgotPasswordForm } from '@/components/site/auth-forms';

export const metadata: Metadata = { title: 'Reset your password' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Forgot your password?"
      intro="Enter your email and we’ll send you a link to choose a new one."
      aside={
        <Link href="/sign-in" className="font-semibold text-noble underline underline-offset-4">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
