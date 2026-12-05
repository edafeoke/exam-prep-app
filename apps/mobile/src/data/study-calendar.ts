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

export function getStudyStreak(
  completedDays: readonly string[],
  today: string,
) {
  const days = new Set(completedDays);
  const previousDay = (day: string) =>
    new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000)
      .toISOString()
      .slice(0, 10);
  let day = days.has(today) ? today : previousDay(today);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = previousDay(day);
  }
  return streak;
}
