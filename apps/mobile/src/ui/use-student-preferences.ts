import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import {
  getStudentPreferences,
  loadStudentInbox,
  studentInboxKey,
  studentPreferencesKey,
} from '../data/student-preferences';
import { getDailyStudyPlan, studyPlanKey } from '../data/study-plan';
import type { ExamSlug } from '@exam-prep/shared-types';
import { hasStudyContent } from '../data/study-content';

export function useStudentPreferences(ownerId: string) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: studentPreferencesKey(ownerId),
    queryFn: () => getStudentPreferences(db, ownerId),
    networkMode: 'always',
  });
}

export function useStudentInbox(ownerId: string, reminderDay?: string) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: [...studentInboxKey(ownerId), reminderDay ?? null],
    queryFn: () => loadStudentInbox(db, ownerId, reminderDay),
    networkMode: 'always',
    staleTime: 0,
  });
}

export function useDailyPlan(
  ownerId: string,
  studyDay: string,
  exam: ExamSlug | null,
) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: [...studyPlanKey(ownerId), studyDay, exam],
    queryFn: () =>
      exam ? getDailyStudyPlan(db, ownerId, studyDay, exam) : null,
    enabled: hasStudyContent(exam),
    networkMode: 'always',
  });
}
