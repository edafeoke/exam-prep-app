'use client';

import type { PremiumPlanSummary } from '@exam-prep/shared-types';
import { useActionState } from 'react';
import { buyPremium } from '@/app/(site)/pay/actions';
import { FormAlert, SubmitButton } from '@/components/site/form';
import { checkoutPlanId } from '@/lib/pricing-options';
import { PlanOptions } from './plan-options';

export function AccountCheckout({
  plans,
  initialPlan,
}: {
  plans: PremiumPlanSummary[];
  initialPlan?: string;
}) {
  const [state, action] = useActionState<{ error?: string }, FormData>(
    buyPremium,
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-6">
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <PlanOptions
        plans={plans}
        value={checkoutPlanId(plans, initialPlan)}
      />
      <SubmitButton pending="Opening Paystack…">Continue to Paystack</SubmitButton>
      <p className="text-center text-sm text-noble-muted">
        Card, bank transfer or USSD, processed by Paystack. One payment, no
        automatic renewal.
      </p>
    </form>
  );
}
