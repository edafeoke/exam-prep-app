import { premiumFeatures, type PremiumFeature } from '@exam-prep/shared-types';

/** Premium given by an admin rather than bought; not a plan anyone can buy. */
export const grantPlanId = 'complimentary';
export const grantPlanName = 'Complimentary Premium';

/** Everything Premium unlocks, or nothing on the free plan. */
export function featuresFor(premium: boolean): PremiumFeature[] {
  return premium ? [...premiumFeatures] : [];
}

const day = 24 * 60 * 60 * 1000;

/**
 * When a newly paid period starts and ends. Time still left on an active
 * subscription is kept: the new period starts when the current one ends.
 */
export function premiumPeriod(
  paidAt: Date,
  currentExpiry: Date | null,
  days: number,
) {
  const startsAt =
    currentExpiry && currentExpiry > paidAt ? currentExpiry : paidAt;
  return { startsAt, expiresAt: new Date(startsAt.getTime() + days * day) };
}
