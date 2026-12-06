import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import type { StreakSummary } from '../data/streak';
import {
  planStreakReminders,
  reminderDaysAhead,
  reminderId,
} from '../data/streak-reminder';

async function cancelAll() {
  await Promise.all(
    Array.from({ length: reminderDaysAhead }, (_, offset) =>
      Notifications.cancelScheduledNotificationAsync(reminderId(offset)),
    ),
  );
}

async function sync(summary: StreakSummary | undefined, enabled: boolean) {
  await cancelAll();
  if (!enabled || !summary) return;
  // Ask only once the student has started practising, so the prompt has a reason.
  const started =
    summary.streak > 0 ||
    summary.answeredToday > 0 ||
    summary.badges.length > 0;
  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && started && current.canAskAgain) {
    ({ granted } = await Notifications.requestPermissionsAsync());
  }
  if (!granted) return;
  for (const reminder of planStreakReminders(summary)) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.at,
      },
    });
  }
}

/** Keeps the evening streak reminders in step with today's progress. */
export function useStreakReminder(
  summary: StreakSummary | undefined,
  enabled: boolean | undefined,
) {
  const latest = useRef(summary);
  latest.current = summary;
  // Reschedule only when a field the reminders use changes.
  const key = summary
    ? `${summary.streak}:${summary.answeredToday}:${summary.doneToday}`
    : '';
  useEffect(() => {
    if (enabled === undefined) return;
    void sync(latest.current, enabled).catch(() => {
      // Reminders are a nicety; studying works without them.
    });
  }, [key, enabled]);
}
