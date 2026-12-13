import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { GoogleRegisterForm } from '@/components/site/admin-access-forms';
import { AuthShell } from '@/components/site/auth-shell';
import { isAppFlow, safeNext } from '@/lib/next-path';
import { loadPlans } from '@/lib/plans';
import { googleTicketCookie, readTicket } from '@/lib/sign-in-steps';

export const metadata: Metadata = { title: 'Finish creating your account' };

export default async function GoogleRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next ? safeNext(params.next) : undefined;
  const google = readTicket((await cookies()).get(googleTicketCookie)?.value);
  if (!google)
    redirect(next ? `/register?next=${encodeURIComponent(next)}` : '/register');
  const appFlow = isAppFlow(next);
  const plans = appFlow ? null : await loadPlans();
  return (
    <AuthShell
      title="Almost there"
      appFlow={appFlow}
      intro={
        <>
          You’re signing up as <strong className="text-noble-ink">{google.email}</strong>.
          Choose your exam to finish.
        </>
      }
    >
      <GoogleRegisterForm next={next} name={google.name} plans={plans ?? undefined} />
    </AuthShell>
  );
}
