import type { ExamCategory, ExamSlug } from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';
import { studyContent } from './study-content.ts';

export const availableStudySubject: Partial<Record<ExamSlug, string>> =
  Object.fromEntries(
    Object.values(studyContent).map(({ exam, subject }) => [exam, subject]),
  );

const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const calendarLabel = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function calendarTime(value: string | null | undefined) {
  if (!value || !dateOnly.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    return null;
  return date.getTime();
}

export function formatCalendarDate(day: string) {
  const time = calendarTime(day);
  return time === null ? day : calendarLabel.format(time);
}

export function getExamCountdown(
  confirmedStartDate: string | null | undefined,
  studyDay: string,
) {
  const start = calendarTime(confirmedStartDate);
  const today = calendarTime(studyDay);
  if (start === null || today === null) return null;
  return {
    daysUntil: (start - today) / 86_400_000,
    dateLabel: calendarLabel.format(start),
  };
}

export function readCachedExamCatalog(db: SQLiteDatabase) {
  return db.getAllAsync<ExamCategory>(
    'SELECT slug, name, confirmed_start_date AS confirmedStartDate FROM exam_catalog ORDER BY name',
  );
}

export async function saveExamCatalog(
  db: SQLiteDatabase,
  exams: readonly ExamCategory[],
) {
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM exam_catalog');
    for (const { slug, name, confirmedStartDate } of exams) {
      await tx.runAsync(
        'INSERT INTO exam_catalog (slug, name, confirmed_start_date) VALUES (?, ?, ?)',
        slug,
        name,
        calendarTime(confirmedStartDate) === null
          ? null
          : (confirmedStartDate ?? null),
      );
    }
  });
}
