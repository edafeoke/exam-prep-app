import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminSetupForm } from '@/components/site/admin-access-forms';
import { AuthShell } from '@/components/site/auth-shell';
import { callApi, currentAccount } from '@/lib/session';

export const metadata: Metadata = { title: 'Set up Exam Noble', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AdminSetupPage() {
  const { open } = await callApi<{ open: boolean }>('auth/admin-setup');
  if (!open) redirect('/sign-in?next=/admin');
  // Signed in as a student: the owner must be a separate account.
  const account = await currentAccount().catch(() => null);
  return (
    <AuthShell
      title="Create the owner account"
      intro="No administrator exists yet. The account you create now becomes the owner: it runs the admin and invites everyone else. You’ll set up two-factor authentication next."
    >
      {account && (
        <p className="mb-5 rounded-xl border border-[#EEDB9E] bg-[#FFF6DD] px-4 py-3 text-[0.95rem] text-[#6B4A12]">
          You’re signed in as {account.email}. The owner needs its own email.
        </p>
      )}
      <AdminSetupForm />
    </AuthShell>
  );
}
