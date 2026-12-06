import { getStudyDay } from './study-calendar.ts';
import { streakQuestionTarget, type StreakSummary } from './streak.ts';

/** 7 pm in Lagos (UTC+1 all year). */
const reminderHourUtc = 18;
/** Reminders queued ahead, so one still arrives if the app is not opened. */
export const reminderDaysAhead = 3;
export const reminderId = (offset: number) => `streak-reminder-${offset}`;

export interface PlannedReminder {
  id: string;
  at: number;
  title: string;
  body: string;
}

const dayAfter = (day: string, offset: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);

/**
 * The evening reminders to keep queued: tonight only while today's
 * questions are still to do, then one each evening after.
 */
export function planStreakReminders(
  summary: Pick<StreakSummary, 'streak' | 'doneToday' | 'answeredToday'>,
  now = new Date(),
): PlannedReminder[] {
  const today = getStudyDay(now);
  const planned: PlannedReminder[] = [];
  for (let offset = 0; offset < reminderDaysAhead; offset += 1) {
    const day = dayAfter(today, offset);
    const at = Date.parse(
      `${day}T${String(reminderHourUtc).padStart(2, '0')}:00:00Z`,
    );
    if (at <= now.getTime()) continue;
    if (offset === 0 && summary.doneToday) continue;
    const tonight = offset === 0;
    const left = Math.max(0, streakQuestionTarget - summary.answeredToday);
    planned.push({
      id: reminderId(offset),
      at,
      title:
        tonight && summary.streak > 0
          ? `Keep your ${summary.streak}-day streak going 🔥`
          : 'Time for today’s questions 🔥',
      body:
        tonight && summary.answeredToday > 0
          ? `Just ${left} more ${left === 1 ? 'question' : 'questions'} to count today.`
          : `Answer ${streakQuestionTarget} practice questions to count today. It takes about 3 minutes.`,
    });
  }
  return planned;
}
