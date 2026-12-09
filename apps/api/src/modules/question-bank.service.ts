import { createHash } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  questionBankLimit,
  questionPackSchema,
  type QuestionBank,
  type QuestionBankEntry,
  type QuestionDraft,
  type QuestionPack,
} from '@exam-prep/validation';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';

const letters = ['A', 'B', 'C', 'D'];
/** The questions the editorial bank manages: Senior WAEC General Mathematics. */
export const bankScope = {
  packKind: { not: null },
  subject: { slug: 'general-mathematics', exam: { slug: 'senior-waec' } },
} satisfies Prisma.QuestionWhereInput;
export const bankInclude = {
  topic: true,
  options: { orderBy: { label: 'asc' } },
  explanation: true,
} satisfies Prisma.QuestionInclude;
type DraftRow = Prisma.QuestionGetPayload<{ include: typeof bankInclude }>;
type ReleaseRow = Prisma.PublishedQuestionPackGetPayload<object>;

/** Compares prompts ignoring case and spacing, to catch repeats. */
export const promptKey = (prompt: string) =>
  prompt.toLowerCase().replace(/\s+/g, ' ').trim();

export function bankEntry(row: DraftRow): QuestionBankEntry {
  if (!row.packKind || !row.topic || !row.explanation) {
    throw new Error('Editorial question is incomplete');
  }
  return {
    id: row.id,
    revision: row.packRevision,
    topic: row.topic.name,
    kind: row.packKind,
    prompt: row.prompt,
    options: row.options.map((option) => option.text),
    answerIndex: row.options.findIndex((option) => option.isCorrect),
    steps: row.explanation.full.split('\n'),
    reviewed: row.explanation.reviewedAt !== null,
  };
}

function release(row: ReleaseRow): QuestionPack {
  return questionPackSchema.parse({
    ...(row.content as object),
    version: row.version,
    publishedAt: row.publishedAt.toISOString(),
  });
}

@Injectable()
export class QuestionBankService {
  constructor(private readonly db: PrismaService) {}

  async list(): Promise<QuestionBank> {
    const [questions, latest] = await this.db.$transaction([
      this.db.question.findMany({
        where: bankScope,
        include: bankInclude,
        orderBy: { createdAt: 'asc' },
      }),
      this.db.publishedQuestionPack.findFirst({
        orderBy: { version: 'desc' },
        select: { version: true },
      }),
    ]);
    return {
      questions: questions.map(bankEntry),
      latestVersion: latest?.version ?? null,
    };
  }

  async save(draft: QuestionDraft, edit?: { id: string; revision: number }) {
    return this.transaction((tx) => this.saveIn(tx, draft, edit));
  }

  /**
   * Adds several drafts at once: all of them or none. Questions whose prompt
   * is already in the bank, or repeated in the file, are refused.
   */
  async importMany(drafts: QuestionDraft[], actorId: string) {
    return this.transaction(async (tx) => {
      const existing = await tx.question.findMany({
        where: bankScope,
        select: { prompt: true },
      });
      const total = existing.length + drafts.length;
      if (total > questionBankLimit) {
        throw new ConflictException(
          `This would make ${total} questions; the bank holds ${questionBankLimit}. Import ${Math.max(0, questionBankLimit - existing.length)} or fewer.`,
        );
      }
      const seen = new Set(existing.map(({ prompt }) => promptKey(prompt)));
      drafts.forEach((draft, index) => {
        const key = promptKey(draft.prompt);
        if (seen.has(key))
          throw new ConflictException(
            `Question ${index + 1} is already in the bank or repeated in the file`,
          );
        seen.add(key);
      });
      for (const draft of drafts) await this.saveIn(tx, draft, undefined, true);
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'question.imported',
          metadata: { count: drafts.length },
        },
      });
      return { imported: drafts.length, total };
    });
  }

  private async saveIn(
    tx: Prisma.TransactionClient,
    draft: QuestionDraft,
    edit?: { id: string; revision: number },
    skipLimit = false,
  ) {
    {
      const original = edit
        ? await this.current(tx, edit.id, edit.revision)
        : null;
      if (
        !edit &&
        !skipLimit &&
        (await tx.question.count({ where: bankScope })) >= questionBankLimit
      ) {
        throw new ConflictException(
          `This question bank is limited to ${questionBankLimit} questions`,
        );
      }
      const subject = await tx.subject.findFirstOrThrow({
        where: bankScope.subject,
        select: { id: true },
      });
      const slug = createHash('sha256')
        .update(draft.topic.toLowerCase())
        .digest('hex');
      const topic = await tx.topic.upsert({
        where: { subjectId_slug: { subjectId: subject.id, slug } },
        create: { slug, subjectId: subject.id, name: draft.topic },
        update: {},
        select: { id: true },
      });
      const options = draft.options.map((text, index) => ({
        label: letters[index]!,
        text,
        isCorrect: index === draft.answerIndex,
      }));
      const explanation = {
        full: draft.steps.join('\n'),
        simple: draft.steps[0]!,
        reviewedAt: null,
      };
      const fields = {
        topicId: topic.id,
        prompt: draft.prompt,
        packKind: draft.kind,
      };
      const row = original
        ? await tx.question.update({
            where: { id: original.id, packRevision: original.packRevision },
            data: {
              ...fields,
              packRevision: { increment: 1 },
              options: { deleteMany: {} },
              explanation: { update: explanation },
            },
            include: bankInclude,
          })
        : await tx.question.create({
            data: {
              ...fields,
              subjectId: subject.id,
              source: 'original',
              options: { create: options },
              explanation: { create: explanation },
            },
            include: bankInclude,
          });
      if (!original) return bankEntry(row);
      await tx.questionOption.createMany({
        data: options.map((option) => ({ ...option, questionId: row.id })),
      });
      return bankEntry(
        await tx.question.findUniqueOrThrow({
          where: { id: row.id },
          include: bankInclude,
        }),
      );
    }
  }

  async review(id: string, revision: number, actorId: string) {
    return this.transaction(async (tx) => {
      const current = await this.current(tx, id, revision);
      if (current.explanation?.reviewedAt) return bankEntry(current);
      const reviewed = await tx.question.update({
        where: { id, packRevision: revision },
        data: {
          packRevision: { increment: 1 },
          explanation: { update: { reviewedAt: new Date() } },
        },
        include: bankInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'question.reviewed',
          target: id,
          metadata: { revision },
        },
      });
      return bankEntry(reviewed);
    });
  }

  async publish(actorId: string) {
    return this.transaction(async (tx) => {
      const rows = await tx.question.findMany({
        where: bankScope,
        include: bankInclude,
        orderBy: { id: 'asc' },
      });
      if (!rows.length || rows.some((row) => !row.explanation?.reviewedAt)) {
        throw new ConflictException(
          'Add questions and review every draft before publishing',
        );
      }
      const fingerprint = createHash('sha256')
        .update(
          JSON.stringify(
            rows.map(({ id, packRevision }) => [id, packRevision]),
          ),
        )
        .digest('hex');
      const latest = await tx.publishedQuestionPack.findFirst({
        orderBy: { version: 'desc' },
      });
      if (latest?.fingerprint === fingerprint) return release(latest);

      const practice = new Map<string, QuestionPack['mock']>();
      const mock: QuestionPack['mock'] = [];
      for (const row of rows) {
        const { prompt, options, answerIndex, steps, topic, kind } =
          bankEntry(row);
        const question = { prompt, options, answerIndex, steps };
        if (kind === 'MOCK') {
          mock.push(question);
        } else {
          const group = practice.get(topic) ?? [];
          group.push(question);
          practice.set(topic, group);
        }
      }
      const row = await tx.publishedQuestionPack.create({
        data: {
          fingerprint,
          content: {
            practice: Array.from(practice, ([topic, questions]) => ({
              topic,
              questions,
            })),
            mock,
          },
        },
      });
      const published = release(row);
      await tx.question.updateMany({
        where: { id: { in: rows.map(({ id }) => id) }, publishedAt: null },
        data: { publishedAt: row.publishedAt },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'question-pack.published',
          target: String(row.version),
        },
      });
      return published;
    });
  }

  async latest() {
    const row = await this.db.publishedQuestionPack.findFirst({
      orderBy: { version: 'desc' },
    });
    return row ? release(row) : null;
  }

  private async current(
    tx: Prisma.TransactionClient,
    id: string,
    revision: number,
  ) {
    const row = await tx.question.findFirst({
      where: { id, ...bankScope },
      include: bankInclude,
    });
    if (!row) throw new NotFoundException('Question not found');
    if (row.packRevision !== revision) {
      throw new ConflictException(
        'This question changed. Reload it before continuing.',
      );
    }
    return row;
  }

  private async transaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    try {
      return await this.db.$transaction(operation, {
        isolationLevel: 'Serializable',
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2002', 'P2025', 'P2034'].includes(error.code)
      ) {
        throw new ConflictException(
          'The question bank changed. Refresh and try again.',
        );
      }
      throw error;
    }
  }
}
