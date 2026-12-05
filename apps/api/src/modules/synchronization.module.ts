import {
  Body,
  ConflictException,
  Controller,
  HttpCode,
  Injectable,
  Module,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { SyncAcknowledgement } from '@exam-prep/shared-types';
import { syncBatchSchema, type SyncBatch } from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../common/http';
import { PrismaService } from '../database/prisma.service';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';

class SyncBatchDto extends contractDto(syncBatchSchema) {}

@Injectable()
class SynchronizationService {
  constructor(private readonly database: PrismaService) {}

  async accept(userId: string, batch: SyncBatch): Promise<SyncAcknowledgement> {
    await this.database.$transaction(async (transaction) => {
      const items = batch.events.map((event) => ({
        ...event,
        userId,
        occurredAt: new Date(event.occurredAt),
      }));
      await transaction.syncEvent.createMany({
        data: items,
        skipDuplicates: true,
      });
      const existing = await transaction.syncEvent.findMany({
        where: { id: { in: items.map(({ id }) => id) } },
      });
      const byId = new Map(existing.map((event) => [event.id, event]));
      for (const item of items) {
        const row = byId.get(item.id);
        const payload = row?.payload;
        if (
          !row ||
          row.userId !== userId ||
          row.kind !== item.kind ||
          row.occurredAt.getTime() !== item.occurredAt.getTime() ||
          typeof payload !== 'object' ||
          !payload ||
          !('exam' in payload) ||
          payload.exam !== item.payload.exam
        ) {
          throw new ConflictException('An event identifier is already in use');
        }
      }
    });
    return { accepted: [...new Set(batch.events.map(({ id }) => id))] };
  }
}

@ApiTags('Synchronization')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('sync')
class SynchronizationController {
  constructor(private readonly sync: SynchronizationService) {}

  @Post('events')
  @HttpCode(200)
  @ApiContractBody(syncBatchSchema)
  accept(@Req() request: AuthenticatedRequest, @Body() batch: SyncBatchDto) {
    return this.sync.accept(request.user.id, batch);
  }
}

@Module({
  providers: [SynchronizationService],
  controllers: [SynchronizationController],
})
export class SynchronizationModule {}
