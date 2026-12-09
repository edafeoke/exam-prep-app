import {
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  AdminMockExams,
  AdminSubject,
  AdminTopic,
  ExamSlug,
} from '@exam-prep/shared-types';
import {
  questionBankLimit,
  questionPackSchema,
  renameSchema,
  subjectCreateSchema,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../../common/http';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AdminGuard, type AuthenticatedRequest } from '../session.guard';
import { bankTopicSlug, isBankTopicSlug, slugify } from './rules';

class SubjectCreateDto extends contractDto(subjectCreateSchema) {}
class RenameDto extends contractDto(renameSchema) {}

const bankScope = {
  packKind: { not: null },
  subject: { slug: 'general-mathematics', exam: { slug: 'senior-waec' } },
} satisfies Prisma.QuestionWhereInput;

const taken = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

/** Subjects, topics and the mock in the question bank. */
@Injectable()
export class ContentAdminService {
  constructor(private readonly database: PrismaService) {}

  async subjects(): Promise<AdminSubject[]> {
    const rows = await this.database.subject.findMany({
      orderBy: [{ exam: { name: 'asc' } }, { name: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        exam: { select: { slug: true } },
        _count: { select: { topics: true, questions: true } },
      },
    });
    const published = await this.database.question.groupBy({
      by: ['subjectId'],
      where: { publishedAt: { not: null } },
      orderBy: { subjectId: 'asc' },
      _count: { _all: true },
    });
    const publishedBy = new Map(
      published.map((row) => [
        row.subjectId,
        (row._count as { _all: number })._all,
      ]),
    );
    return rows.map((row) => ({
      id: row.id,
      exam: row.exam.slug as ExamSlug,
      slug: row.slug,
      name: row.name,
      topics: row._count.topics,
      questions: row._count.questions,
      published: publishedBy.get(row.id) ?? 0,
    }));
  }

  async createSubject(input: SubjectCreateDto, actorId: string) {
    const exam = await this.database.examCategory.findUnique({
      where: { slug: input.exam },
      select: { id: true },
    });
    if (!exam)
      throw new NotFoundException('That exam isn’t set up on the server');
    try {
      const subject = await this.database.subject.create({
        data: { examId: exam.id, name: input.name, slug: slugify(input.name) },
        select: { id: true, slug: true },
      });
      await this.audit(actorId, 'subject.created', subject.id, {
        exam: input.exam,
        name: input.name,
      });
      return subject;
    } catch (error) {
      if (taken(error))
        throw new ConflictException(
          'This exam already has a subject with that name',
        );
      throw error;
    }
  }

  async renameSubject(id: string, name: string, actorId: string) {
    const subject = await this.database.subject.findUnique({
      where: { id },
      select: { name: true },
    });
    if (!subject) throw new NotFoundException('Subject not found');
    await this.database.subject.update({ where: { id }, data: { name } });
    await this.audit(actorId, 'subject.renamed', id, {
      from: subject.name,
      to: name,
    });
    return { id, name };
  }

  async topics(subjectId: string): Promise<AdminTopic[]> {
    const rows = await this.database.topic.findMany({
      where: { subjectId },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        _count: { select: { questions: true, progress: true } },
        questions: {
          where: { publishedAt: { not: null } },
          select: { id: true },
        },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      questions: row._count.questions,
      published: row.questions.length,
      students: row._count.progress,
    }));
  }

  /**
   * Renames a topic. Question-bank topics are found by a hash of their name,
   * so that key moves with the name; the next published pack uses it.
   */
  async renameTopic(id: string, name: string, actorId: string) {
    const topic = await this.database.topic.findUnique({
      where: { id },
      select: { name: true, slug: true, subjectId: true },
    });
    if (!topic) throw new NotFoundException('Topic not found');
    const slug = isBankTopicSlug(topic.slug) ? bankTopicSlug(name) : topic.slug;
    try {
      await this.database.topic.update({ where: { id }, data: { name, slug } });
    } catch (error) {
      if (taken(error))
        throw new ConflictException(
          'Another topic in this subject already has that name',
        );
      throw error;
    }
    await this.audit(actorId, 'topic.renamed', id, {
      from: topic.name,
      to: name,
    });
    return { id, name };
  }

  async mockExams(): Promise<AdminMockExams> {
    const [questions, releases] = await this.database.$transaction([
      this.database.question.findMany({
        where: bankScope,
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          prompt: true,
          packKind: true,
          topic: { select: { name: true } },
          explanation: { select: { reviewedAt: true } },
        },
      }),
      this.database.publishedQuestionPack.findMany({
        orderBy: { version: 'desc' },
        take: 20,
      }),
    ]);
    const mock = questions.filter((row) => row.packKind === 'MOCK');
    return {
      bank: {
        mockQuestions: mock.length,
        reviewed: mock.filter((row) => row.explanation?.reviewedAt).length,
        practiceQuestions: questions.length - mock.length,
        limit: questionBankLimit,
        questions: mock.map((row) => ({
          id: row.id,
          prompt: row.prompt,
          topic: row.topic?.name ?? '—',
          reviewed: Boolean(row.explanation?.reviewedAt),
        })),
      },
      releases: releases.map((row) => {
        const content = questionPackSchema.safeParse({
          ...(row.content as object),
          version: row.version,
          publishedAt: row.publishedAt.toISOString(),
        });
        return {
          version: row.version,
          publishedAt: row.publishedAt.toISOString(),
          practice: content.success
            ? content.data.practice.reduce(
                (sum, set) => sum + set.questions.length,
                0,
              )
            : 0,
          mock: content.success ? content.data.mock.length : 0,
        };
      }),
    };
  }

  private audit(
    actorId: string,
    action: string,
    target: string,
    metadata: object,
  ) {
    return this.database.auditLog.create({
      data: {
        actorId,
        action,
        target,
        metadata: metadata as Prisma.InputJsonObject,
      },
    });
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin')
export class ContentAdminController {
  constructor(private readonly content: ContentAdminService) {}

  @Get('subjects')
  subjects() {
    return this.content.subjects();
  }

  @Post('subjects')
  @ApiContractBody(subjectCreateSchema)
  createSubject(
    @Body() body: SubjectCreateDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.content.createSubject(body, request.user.id);
  }

  @Patch('subjects/:id')
  @ApiContractBody(renameSchema)
  renameSubject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RenameDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.content.renameSubject(id, body.name, request.user.id);
  }

  @Get('topics')
  topics(@Query('subject', ParseUUIDPipe) subject: string) {
    return this.content.topics(subject);
  }

  @Patch('topics/:id')
  @ApiContractBody(renameSchema)
  renameTopic(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RenameDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.content.renameTopic(id, body.name, request.user.id);
  }

  @Get('mock-exams')
  mockExams() {
    return this.content.mockExams();
  }
}
