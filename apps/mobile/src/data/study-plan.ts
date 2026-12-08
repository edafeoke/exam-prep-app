import type { ExamSlug } from '@exam-prep/shared-types';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getMathsTopicAccuracy } from './maths-progress.ts';
import { getPracticeTopics } from './practice-store.ts';
import { seniorWaecMock } from './senior-waec-mock.ts';
import { studyContentFor } from './study-content.ts';

type PlanReason = 'resume' | 'weak' | 'untried' | 'review';

interface PlanRow {
  setId: string;
  topic: string;
  questionCount: number;
  studyDay: string;
  reason: PlanReason;
  canStart: number;
  hasActiveAttempt: number;
  complete: number;
}

export interface DailyStudyPlan {
  setId: string;
  topic: string;
  questionCount: number;
  studyDay: string;
  reason: PlanReason;
  status: 'ready' | 'in-progress' | 'complete';
}

export const allStudyPlansKey = ['study-plan'] as const;
export const studyPlanKey = (ownerId: string) =>
  [...allStudyPlansKey, ownerId] as const;

const weakAccuracy = 0.7;
const priority: Record<PlanReason, number> = {
  resume: 0,
  weak: 1,
  untried: 2,
  review: 3,
};

export async function migrateDailyStudyPlans(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE daily_study_plans (
      owner_id TEXT NOT NULL,
      study_day TEXT NOT NULL,
      set_id TEXT NOT NULL REFERENCES practice_sets (id),
      reason TEXT NOT NULL CHECK (reason IN ('resume', 'weak', 'untried', 'review')),
      PRIMARY KEY (owner_id, study_day)
    );
  `);
}

// A guest can change exams, so a saved plan only counts for the current one.
function readPlan(
  db: SQLiteDatabase,
  ownerId: string,
  studyDay: string,
  exam: ExamSlug,
) {
  return db.getFirstAsync<PlanRow>(
    `SELECT p.set_id AS setId, p.study_day AS studyDay, p.reason, s.topic,
         s.question_count AS questionCount,
         (s.pack_version IS NULL OR s.pack_version = (SELECT MAX(version) FROM question_packs)) AS canStart,
         EXISTS (SELECT 1 FROM practice_attempts a
           WHERE a.owner_id = p.owner_id AND a.set_id = p.set_id AND a.completed_at IS NULL) AS hasActiveAttempt,
         EXISTS (SELECT 1 FROM practice_attempts a
           WHERE a.owner_id = p.owner_id AND a.set_id = p.set_id AND a.study_day = p.study_day) AS complete
       FROM daily_study_plans p JOIN practice_sets s ON s.id = p.set_id
       WHERE p.owner_id = ? AND p.study_day = ? AND s.exam_slug = ?`,
    ownerId,
    studyDay,
    exam,
  );
}

function availablePlan(row: PlanRow | null): DailyStudyPlan | null {
  if (!row || !(row.canStart || row.hasActiveAttempt || row.complete))
    return null;
  const {
    setId,
    topic,
    questionCount,
    studyDay,
    reason,
    hasActiveAttempt,
    complete,
  } = row;
  return {
    setId,
    topic,
    questionCount,
    studyDay,
    reason,
    status: complete ? 'complete' : hasActiveAttempt ? 'in-progress' : 'ready',
  };
}

export async function getDailyStudyPlan(
  db: SQLiteDatabase,
  ownerId: string,
  studyDay: string,
  exam: ExamSlug = seniorWaecMock.exam,
): Promise<DailyStudyPlan | null> {
  const subject = studyContentFor(exam)?.subject;
  if (!subject) return null;
  const existing = availablePlan(await readPlan(db, ownerId, studyDay, exam));
  if (existing) return existing;

  let plan: DailyStudyPlan | null = null;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const saved = availablePlan(await readPlan(tx, ownerId, studyDay, exam));
    if (saved) {
      plan = saved;
      return;
    }
    const [sets, topicAccuracy] = await Promise.all([
      getPracticeTopics(tx, ownerId, exam),
      getMathsTopicAccuracy(tx, ownerId, studyDay, exam),
    ]);
    const history = new Map(
      topicAccuracy.map(({ topic, correct, answered }) => [
        topic.toLowerCase(),
        { accuracy: correct / answered, answered },
      ]),
    );
    const candidates = sets
      .filter(
        (set) =>
          set.subject === subject && (set.canStart || set.hasActiveAttempt),
      )
      .map((set) => {
        const results = history.get(set.topic.toLowerCase());
        let reason: PlanReason = 'review';
        if (set.hasActiveAttempt) reason = 'resume';
        else if (!results) reason = 'untried';
        else if (results.accuracy < weakAccuracy) reason = 'weak';
        return {
          set,
          reason,
          accuracy: results?.accuracy ?? 0,
          answered: results?.answered ?? 0,
        };
      })
      .sort(
        (a, b) =>
          priority[a.reason] - priority[b.reason] ||
          a.accuracy - b.accuracy ||
          a.answered - b.answered ||
          Number(Boolean(a.set.latestResultId)) -
            Number(Boolean(b.set.latestResultId)) ||
          a.set.topic.localeCompare(b.set.topic) ||
          a.set.id.localeCompare(b.set.id),
      );

    const recommendation = candidates[0];
    if (!recommendation) return;
    await tx.runAsync(
      `INSERT INTO daily_study_plans (owner_id, study_day, set_id, reason) VALUES (?, ?, ?, ?)
       ON CONFLICT (owner_id, study_day) DO UPDATE SET set_id = excluded.set_id, reason = excluded.reason`,
      ownerId,
      studyDay,
      recommendation.set.id,
      recommendation.reason,
    );
    plan = availablePlan(await readPlan(tx, ownerId, studyDay, exam));
  });
  return plan;
}
