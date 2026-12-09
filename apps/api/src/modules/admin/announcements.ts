import { randomUUID } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  AdminAnnouncement,
  StudentMessage,
} from '@exam-prep/shared-types';
import {
  announcementSchema,
  type AnnouncementInput,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../../common/http';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AdminGuard, type AuthenticatedRequest } from '../session.guard';
import { describeAudience } from './rules';

class AnnouncementDto extends contractDto(announcementSchema) {}

export const announcementKind = 'announcement';

const payloadOf = (value: Prisma.JsonValue) => {
  const payload = (value ?? {}) as Record<string, unknown>;
  return {
    announcementId: String(payload.announcementId ?? ''),
    title: String(payload.title ?? ''),
    body: String(payload.body ?? ''),
  };
};

/** Messages from the Exam Noble team, shown in the app's Notifications. */
@Injectable()
export class AnnouncementsService {
  constructor(private readonly database: PrismaService) {}

  async send(input: AnnouncementInput, actorId: string) {
    const { audience } = input;
    const where: Prisma.UserWhereInput = {
      role: 'STUDENT',
      deletedAt: null,
      ...(audience.kind === 'exam' && { examSlug: audience.exam }),
      ...(audience.kind === 'student' && { id: audience.studentId }),
    };
    const recipients = await this.database.user.findMany({
      where,
      select: { id: true, profile: { select: { nickname: true } } },
    });
    if (!recipients.length)
      throw new NotFoundException(
        audience.kind === 'student'
          ? 'Student not found'
          : 'No students match this audience yet',
      );
    const announcementId = randomUUID();
    const payload = { announcementId, title: input.title, body: input.body };
    const label = describeAudience(
      audience,
      audience.kind === 'student'
        ? (recipients[0]?.profile?.nickname ?? 'Student')
        : undefined,
    );
    await this.database.$transaction([
      this.database.notification.createMany({
        data: recipients.map(({ id }) => ({
          userId: id,
          kind: announcementKind,
          payload,
        })),
      }),
      this.database.auditLog.create({
        data: {
          actorId,
          action: 'announcement.sent',
          target: announcementId,
          metadata: {
            title: input.title,
            body: input.body,
            audience: label,
            recipients: recipients.length,
          },
        },
      }),
    ]);
    return { id: announcementId, recipients: recipients.length };
  }

  async history(): Promise<AdminAnnouncement[]> {
    const rows = await this.database.auditLog.findMany({
      where: { action: 'announcement.sent' },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        target: true,
        metadata: true,
        createdAt: true,
        actor: { select: { email: true } },
      },
    });
    const reads = await Promise.all(
      rows.map((row) =>
        this.database.notification.count({
          where: {
            kind: announcementKind,
            readAt: { not: null },
            payload: { path: ['announcementId'], equals: row.target ?? '' },
          },
        }),
      ),
    );
    return rows.map((row, index) => {
      const meta = (row.metadata ?? {}) as Record<string, unknown>;
      return {
        id: row.target ?? '',
        title: String(meta.title ?? ''),
        body: String(meta.body ?? ''),
        audience: String(meta.audience ?? ''),
        recipients: Number(meta.recipients ?? 0),
        read: reads[index] ?? 0,
        sentAt: row.createdAt.toISOString(),
        sentBy: row.actor?.email ?? null,
      };
    });
  }

  async inbox(userId: string): Promise<StudentMessage[]> {
    const rows = await this.database.notification.findMany({
      where: { userId, kind: announcementKind },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { id: true, payload: true, readAt: true, createdAt: true },
    });
    return rows.map((row) => {
      const { title, body } = payloadOf(row.payload);
      return {
        id: row.id,
        title,
        body,
        sentAt: row.createdAt.toISOString(),
        read: row.readAt !== null,
      };
    });
  }

  async markRead(userId: string, id: string) {
    const { count } = await this.database.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { id, updated: count > 0 };
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin/announcements')
export class AnnouncementsAdminController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  history() {
    return this.announcements.history();
  }

  @Post()
  @ApiContractBody(announcementSchema)
  send(@Body() body: AnnouncementDto, @Req() request: AuthenticatedRequest) {
    return this.announcements.send(body, request.user.id);
  }
}
