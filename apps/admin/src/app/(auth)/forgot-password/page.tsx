import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/site/auth-shell';
import { ForgotPasswordForm } from '@/components/site/auth-forms';
import { isAppFlow, safeNext } from '@/lib/next-path';

export const metadata: Metadata = { title: 'Reset your password' };

export default async function ForgotPasswordPage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next: rawNext } = await searchParams;
  const next = rawNext ? safeNext(rawNext) : undefined;
  return (
    <AuthShell
      title="Forgot your password?"
      intro="Enter your email and we’ll send you a link to choose a new one."
      appFlow={isAppFlow(next)}
      aside={
        <Link href={next ? `/sign-in?next=${encodeURIComponent(next)}` : '/sign-in'} className="font-semibold text-noble underline underline-offset-4">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
