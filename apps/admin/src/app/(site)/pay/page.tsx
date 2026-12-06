import type { Metadata } from 'next';
import Link from 'next/link';
import { AccountCheckout } from '@/components/pay/account-checkout';
import { PayForm } from '@/components/pay/pay-form';
import { FormAlert } from '@/components/site/form';
import { loadPlans, premiumIncludes } from '@/lib/plans';
import { currentAccount } from '@/lib/session';
import { publicApiBase } from './api-base';

export const metadata: Metadata = {
  title: 'Get Premium',
  description: 'Pay for Exam Noble Premium with Paystack — for yourself, or for a student with their code.',
};
export const dynamic = 'force-dynamic';

export default async function PayPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; plan?: string; for?: string }>;
}) {
  const params = await searchParams;
  const [plans, account] = await Promise.all([
    loadPlans(),
    currentAccount().catch(() => null),
  ]);
  const plan = params.plan?.slice(0, 40);
  const self = account?.role === 'STUDENT' && params.for !== 'code';

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 pb-24 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-[1fr_27rem]">
      <div className="hero-in">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-noble">Premium</p>
        <h1 className="mt-3 font-serif text-[2.6rem] leading-[1.05] tracking-tight text-noble-ink sm:text-5xl">
          {self ? 'Upgrade your account' : 'Pay for a student'}
        </h1>
        <p className="mt-4 max-w-lg text-lg text-noble-muted">
          {self
            ? `Premium is added to ${account.email}. Open the app afterwards and it unlocks.`
            : 'Parents and guardians can pay with the student’s code. No password or app sign-in needed.'}
        </p>
        <ul className="mt-8 flex max-w-md flex-col gap-3">
          {premiumIncludes.map((item) => (
            <li key={item} className="flex gap-3 text-noble-ink">
              <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full bg-noble-gold" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-[1.4rem] border border-noble-line bg-noble-paper p-6 sm:p-8">
        {!plans || plans.length === 0 ? (
          <FormAlert>
            Premium can’t be bought right now. Please try again shortly.
          </FormAlert>
        ) : self ? (
          <>
            <AccountCheckout plans={plans} initialPlan={plan} />
            <p className="mt-6 border-t border-noble-line pt-5 text-center text-sm text-noble-muted">
              Paying for someone else?{' '}
              <Link href="/pay?for=code" className="font-semibold text-noble underline underline-offset-4">
                Use their student code
              </Link>
            </p>
          </>
        ) : (
          <>
            <PayForm
              apiBase={publicApiBase()}
              plans={plans}
              initialCode={params.code?.slice(0, 20)}
              initialPlan={plan}
            />
            {!account && (
              <p className="mt-6 border-t border-noble-line pt-5 text-center text-sm text-noble-muted">
                Are you the student?{' '}
                <Link href={`/sign-in?next=${encodeURIComponent(plan ? `/pay?plan=${plan}` : '/pay')}`} className="font-semibold text-noble underline underline-offset-4">
                  Sign in to pay for your account
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
