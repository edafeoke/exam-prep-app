import type { PremiumPlanSummary } from '@exam-prep/shared-types';

/** Compare the unrounded daily cost of the active plans. */
export function bestDealPlan(plans: readonly PremiumPlanSummary[]) {
  if (plans.length < 2) return undefined;
  return plans.reduce((best, plan) =>
    plan.amountMinor * best.days < best.amountMinor * plan.days ? plan : best,
  );
}

/** Keep the existing checkout default unless the customer chose the year. */
export function checkoutPlanId(plans: readonly PremiumPlanSummary[], requested?: string) {
  return (
    plans.find(({ id }) => id === requested) ??
    plans.findLast(({ id }) => id !== 'yearly') ??
    plans[0]
  )?.id;
}
