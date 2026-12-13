'use client';

import type { PremiumPlanSummary } from '@exam-prep/shared-types';
import { formatMoney } from '@/lib/money';
import { bestDealPlan } from '@/lib/pricing-options';

/** Radio cards for choosing a plan; used by both ways of paying. */
export function PlanOptions({
  plans,
  value,
  onChange,
  name = 'plan',
  includeFree = false,
}: {
  plans: PremiumPlanSummary[];
  value?: string;
  onChange?: (id: string) => void;
  name?: string;
  includeFree?: boolean;
}) {
  const bestDealId = bestDealPlan(plans)?.id;
  const options = includeFree
    ? [
        { id: '', name: 'Free', description: 'Daily practice and worked solutions', amountMinor: 0, currency: 'NGN' },
        ...plans,
      ]
    : plans;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-sm font-semibold text-noble-ink">Choose a plan</legend>
      {options.map((plan) => (
        <label
          key={plan.id}
          className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-noble-line bg-white px-5 py-4 transition-colors has-[:checked]:border-noble has-[:checked]:bg-noble-pale has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-noble/15"
        >
          <span className="flex items-center gap-3">
            <input
              type="radio"
              name={name}
              value={plan.id}
              {...(onChange
                ? { checked: plan.id === value, onChange: () => onChange(plan.id) }
                : { defaultChecked: plan.id === value })}
              className="size-4 accent-[#22794F]"
              required
            />
            <span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-noble-ink">
                {plan.name}
                {plan.id === bestDealId && (
                  <span className="rounded-full bg-noble-gold px-2 py-0.5 text-xs font-bold text-noble-ink">
                    Best deal
                  </span>
                )}
              </span>
              <span className="block text-sm text-noble-muted">{plan.description}</span>
            </span>
          </span>
          <span className="shrink-0 font-serif text-xl tabular-nums text-noble">
            {formatMoney(plan.amountMinor, plan.currency)}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
