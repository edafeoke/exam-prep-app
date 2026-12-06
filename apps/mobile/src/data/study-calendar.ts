const lagosDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Lagos',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getStudyDay(date: Date) {
  const parts = lagosDate.formatToParts(date);
  return ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join('-');
}

export function getNextStudyDayStart(date: Date) {
  // Lagos uses UTC+1 year-round, so the next local midnight falls at 23:00 UTC.
  return Date.parse(`${getStudyDay(date)}T23:00:00.000Z`);
}

export function previousStudyDay(day: string) {
  return new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** Whole days from one study day to a later one. */
export function studyDaysBetween(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

/**
 * Consecutive active days ending today (or yesterday, while today is still
 * open). Bridge days, such as a streak freeze, keep the run going without
 * adding to it.
 */
export function getStudyStreak(
  completedDays: readonly string[],
  today: string,
  bridgeDays: readonly string[] = [],
) {
  const days = new Set(completedDays);
  const bridges = new Set(bridgeDays);
  let day = days.has(today) ? today : previousStudyDay(today);
  let streak = 0;
  for (;;) {
    if (days.has(day)) streak += 1;
    else if (!bridges.has(day)) break;
    day = previousStudyDay(day);
  }
  return streak;
}
