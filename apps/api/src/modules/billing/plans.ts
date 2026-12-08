import { premiumFeatures, type PremiumFeature } from '@exam-prep/shared-types';

/** Premium given by an admin rather than bought; not a plan anyone can buy. */
export const grantPlanId = 'complimentary';
export const grantPlanName = 'Complimentary Premium';

/** Every new student account gets Premium free for this many days. */
export const freeTrialDays = 14;
export const trialPlanId = 'free-trial';
export const trialPlanName = 'Free trial';

/** When an account's free trial ends (it starts when the account is made). */
export function trialEnd(createdAt: Date) {
  return new Date(createdAt.getTime() + freeTrialDays * 24 * 60 * 60 * 1000);
}

/** The later of the newest Premium period's end and the trial's end. */
export function currentPremiumEnd(
  latestExpiry: Date | null | undefined,
  createdAt: Date | null | undefined,
  now: Date,
) {
  const trial = createdAt ? trialEnd(createdAt) : null;
  const candidates = [latestExpiry, trial].filter(
    (date): date is Date => Boolean(date) && date!.getTime() > now.getTime(),
  );
  if (!candidates.length) return null;
  return new Date(Math.max(...candidates.map((date) => date.getTime())));
}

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
