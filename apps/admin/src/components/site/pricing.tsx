import Link from 'next/link';
import type { PremiumPlanSummary } from '@exam-prep/shared-types';
import { formatMoney, freeIncludes, premiumIncludes } from '@/lib/plans';
import { bestDealPlan } from '@/lib/pricing-options';
import { cn } from '@/lib/utils';
import { Reveal } from './reveal';

function Check({ gold }: { gold?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={cn('mt-0.5 size-5 shrink-0', gold ? 'text-noble-gold' : 'text-noble')}>
      <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="m4.5 10.5 3.5 3.5 7.5-8" />
    </svg>
  );
}

export function Pricing({
  plans,
  signedIn,
}: {
  plans: PremiumPlanSummary[] | null;
  signedIn: boolean;
}) {
  const buy = (plan: string) => {
    const pay = `/pay?plan=${encodeURIComponent(plan)}`;
    return signedIn ? pay : `/register?next=${encodeURIComponent(pay)}`;
  };
  const featured = bestDealPlan(plans ?? []);
  return (
    <div className={cn('grid gap-5', plans && plans.length >= 3 ? 'sm:grid-cols-2 xl:grid-cols-4' : 'lg:grid-cols-3')}>
      <Reveal className="flex flex-col rounded-[1.6rem] border border-noble-line bg-noble-paper p-7">
        <p className="font-serif text-2xl text-noble-ink">Free</p>
        <p className="mt-1 text-noble-muted">Everything you need to start.</p>
        <p className="mt-6 font-serif text-5xl text-noble-ink">₦0</p>
        <p className="text-sm text-noble-muted">for as long as you like</p>
        <ul className="mt-7 flex flex-col gap-3 text-[0.95rem]">
          {freeIncludes.map((item) => (
            <li key={item} className="flex gap-2.5"><Check />{item}</li>
          ))}
        </ul>
        <Link href={signedIn ? '/account' : '/register'} className="noble-button-quiet mt-auto self-start pt-2.5 [margin-top:2rem]">
          {signedIn ? 'Go to my account' : 'Create a free account'}
        </Link>
      </Reveal>

      {plans === null ? (
        <div className="rounded-[1.6rem] border border-dashed border-noble-line p-7 lg:col-span-2">
          <p className="font-serif text-2xl">Premium</p>
          <p className="mt-2 text-noble-muted">
            We couldn’t load today’s prices. Refresh the page, or see them on
            the payment page.
          </p>
          <Link href="/pay" className="noble-button-primary mt-6">See Premium prices</Link>
        </div>
      ) : (
        plans.map((plan, index) => {
          const highlight = plan.id === featured?.id;
          const perMonth = Math.round((plan.amountMinor / plan.days) * 30);
          return (
            <Reveal
              key={plan.id}
              delay={(index + 1) * 90}
              className={cn(
                'relative flex flex-col rounded-[1.6rem] p-6',
                highlight
                  ? 'bg-noble-ink text-noble-paper shadow-[0_30px_60px_-30px_rgb(24_48_37/0.8)]'
                  : 'border border-noble-line bg-noble-paper',
              )}
            >
              {highlight && (
                <span className="absolute -top-3 left-7 rounded-full bg-noble-gold px-3 py-1 text-xs font-bold tracking-wide text-noble-ink">
                  Best deal
                </span>
              )}
              <p className="font-serif text-2xl">{plan.name}</p>
              <p className={cn('mt-1', highlight ? 'text-noble-paper/70' : 'text-noble-muted')}>
                {plan.description}
              </p>
              <p className="mt-6 font-serif text-5xl">
                {formatMoney(plan.amountMinor, plan.currency)}
              </p>
              <p className={cn('text-sm', highlight ? 'text-noble-paper/70' : 'text-noble-muted')}>
                for {plan.days} days
                {plan.days > 31 && ` · about ${formatMoney(perMonth, plan.currency)} per 30 days`}
              </p>
              <ul className="mt-7 flex flex-col gap-3 text-[0.95rem]">
                {premiumIncludes.map((item) => (
                  <li key={item} className="flex gap-2.5"><Check gold={highlight} />{item}</li>
                ))}
              </ul>
              <Link
                href={buy(plan.id)}
                className={cn(
                  'mt-8 self-start',
                  highlight
                    ? 'noble-button-primary bg-noble-gold text-noble-ink hover:bg-[#f0b93d]'
                    : 'noble-button-primary',
                )}
              >
                Get {plan.name}
              </Link>
            </Reveal>
          );
        })
      )}
    </div>
  );
}
