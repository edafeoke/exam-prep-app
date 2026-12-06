import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Sidebar } from '@/components/sidebar';
import { SignOut } from '@/components/sign-out';
import { currentAccount } from '@/lib/session';

export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s | Exam Noble Admin' },
  robots: { index: false },
};

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Only administrators: students are sent to their own account page.
  const account = await currentAccount();
  if (!account) redirect('/sign-in?next=/admin');
  if (account.role !== 'ADMIN') redirect('/account');
  return (
    <div className="min-h-screen md:grid md:grid-cols-[13.5rem_1fr]">
      <Sidebar />
      <div className="min-w-0">
        <header className="flex min-h-16 items-center justify-end border-b border-border bg-card px-4 md:px-8">
          <SignOut />
        </header>
        <main className="mx-auto max-w-6xl p-4 pt-8 sm:p-8 sm:pt-12">
          {children}
        </main>
      </div>
    </div>
  );
}
