import type { PremiumPlanSummary } from '@exam-prep/shared-types';
import { callApi } from './session';

export { formatMoney } from './money';

/** What every plan includes, kept in one place for the site and checkout. */
export const freeIncludes = [
  '20 practice questions a day in each subject',
  'Worked solutions for every question you answer',
  'Daily streaks, badges and evening reminders',
  'Join friend challenges with a code',
];

export const premiumIncludes = [
  'Unlimited practice in every subject',
  'Timed mock exams with full marking',
  'Scores and weak topics in Progress',
  'Start friend challenges and invite anyone',
  'A streak freeze every week',
];

/** Plans priced by the API, so the site never shows a stale price. */
export async function loadPlans() {
  try {
    return await callApi<PremiumPlanSummary[]>('payments/plans');
  } catch {
    return null;
  }
}
