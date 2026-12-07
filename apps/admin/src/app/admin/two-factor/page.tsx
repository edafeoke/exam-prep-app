import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { TwoFactorSetupFlow } from '@/components/site/admin-access-forms';
import { AuthShell } from '@/components/site/auth-shell';
import { currentAccount } from '@/lib/session';

export const metadata: Metadata = {
  title: 'Set up two-factor authentication',
  robots: { index: false },
};
export const dynamic = 'force-dynamic';

export default async function TwoFactorSetupPage() {
  const account = await currentAccount();
  if (!account) redirect('/sign-in?next=/admin');
  if (account.role !== 'ADMIN') redirect('/account');
  // Not redirected when already on: turning it on saves a new session,
  // which re-renders this page while the backup codes are on screen.
  return (
    <AuthShell
      title="Protect your admin account"
      intro="Administrators sign in with a password and a code from an authenticator app. It takes about a minute."
    >
      <TwoFactorSetupFlow enabled={Boolean(account.twoFactorEnabled)} />
    </AuthShell>
  );
}
