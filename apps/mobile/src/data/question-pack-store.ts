import { questionPackSchema, type QuestionPack } from '@exam-prep/validation';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { ExamSlug } from '@exam-prep/shared-types';
import { seniorWaecMock } from './senior-waec-mock.ts';
import { studyContentFor } from './study-content.ts';

export const installedPackKey = ['installed-maths-pack'] as const;

export async function migrateQuestionPackDatabase(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE question_packs (
      version INTEGER PRIMARY KEY NOT NULL CHECK (version > 0),
      content TEXT NOT NULL
    );
    ALTER TABLE practice_sets ADD COLUMN pack_version INTEGER REFERENCES question_packs (version);
  `);
}

export async function getInstalledQuestionPack(
  db: SQLiteDatabase,
): Promise<QuestionPack | null> {
  const row = await db.getFirstAsync<{ content: string }>(
    'SELECT content FROM question_packs ORDER BY version DESC LIMIT 1',
  );
  return row ? questionPackSchema.parse(JSON.parse(row.content)) : null;
}

export async function installQuestionPack(
  db: SQLiteDatabase,
  payload: unknown,
) {
  const pack = questionPackSchema.parse(payload);
  let result = pack;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const installed = await getInstalledQuestionPack(tx);
    if (installed && installed.version >= pack.version) {
      result = installed;
      return;
    }
    await tx.runAsync(
      'INSERT INTO question_packs (version, content) VALUES (?, ?)',
      pack.version,
      JSON.stringify(pack),
    );
    for (const [index, set] of pack.practice.entries()) {
      await tx.runAsync(
        `INSERT INTO practice_sets (id, exam_slug, subject, topic, description, question_count, questions_json, pack_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        `downloaded-maths-${pack.version}-${index + 1}`,
        seniorWaecMock.exam,
        seniorWaecMock.subject,
        set.topic,
        `Reviewed question pack · Version ${pack.version}`,
        set.questions.length,
        JSON.stringify(
          set.questions.map((question) => ({ ...question, feedback: {} })),
        ),
        pack.version,
      );
    }
  });
  return result;
}

/**
 * The mock for an exam. The downloadable pack holds Senior WAEC questions
 * only; other exams use the mock shipped with the app.
 */
export function currentMathsMock(
  pack: QuestionPack | null | undefined,
  exam: ExamSlug = seniorWaecMock.exam,
) {
  const content = studyContentFor(exam);
  if (content && !content.downloadablePack) return content.mock;
  return pack?.mock.length
    ? {
        ...seniorWaecMock,
        id: `downloaded-maths-${pack.version}`,
        durationMinutes: Math.max(3, Math.ceil(pack.mock.length * 1.5)),
        questions: pack.mock,
      }
    : seniorWaecMock;
}
