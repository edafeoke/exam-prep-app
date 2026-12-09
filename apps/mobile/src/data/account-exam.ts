import type { AccountExam, ExamSlug } from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';
import { apiRequest } from './api';
import { getSelectedExam, saveSelectedExam } from './database';
import { reconcileExam } from './exam-lock';

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** The exam fixed on the account, or null before it is chosen. */
export async function fetchAccountExam(token: string) {
  const { exam } = await apiRequest<AccountExam>('users/me/exam', {
    headers: auth(token),
  });
  return exam;
}

/**
 * Fixes the exam on the account. The server refuses a different exam once
 * one is set, so one account can't serve students on different exams.
 */
export async function lockAccountExam(token: string, exam: ExamSlug) {
  const saved = await apiRequest<AccountExam>('users/me/exam', {
    method: 'POST',
    headers: { ...auth(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ exam }),
  });
  return saved.exam ?? exam;
}

/**
 * Brings this phone in line with the account's fixed exam. Right after
 * signing in, pass `carryGuestExam` so an exam picked as a guest on this
 * phone moves to an account that doesn't have one yet.
 */
export async function reconcileAccountExam(
  database: SQLiteDatabase,
  userId: string,
  token: string,
  { carryGuestExam = false }: { carryGuestExam?: boolean } = {},
) {
  const own = await getSelectedExam(database, userId);
  const local =
    own ?? (carryGuestExam ? await getSelectedExam(database, 'guest') : null);
  let saved: ExamSlug | null = own;
  const exam = await reconcileExam({
    local,
    fetchRemote: () => fetchAccountExam(token),
    lockRemote: (exam) => lockAccountExam(token, exam),
    saveLocal: async (exam) => {
      await saveSelectedExam(database, exam, userId);
      saved = exam;
    },
  });
  // A carried guest exam is now this account's exam on this phone too.
  if (exam && exam !== saved) await saveSelectedExam(database, exam, userId);
  return exam;
}
