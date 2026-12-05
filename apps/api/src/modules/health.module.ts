import { Controller, Get, Injectable, Module, Res } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { HealthStatus } from '@exam-prep/shared-types';
import type { Response } from 'express';
import { PrismaService } from '../database/prisma.service';
import { JobsModule } from '../jobs/jobs.module';
import { JobsService } from '../jobs/jobs.service';
import { StorageModule } from '../storage/storage.module';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly database: PrismaService,
    private readonly jobs: JobsService,
    private readonly storage: StorageService,
  ) {}

  async readiness(): Promise<HealthStatus> {
    const results = await Promise.allSettled([
      this.database.$queryRaw`SELECT 1`,
      this.jobs.checkRedis(),
      this.storage.checkBucket(),
    ]);
    const signal = (index: number) =>
      results[index]?.status === 'fulfilled' ? 'ok' : 'unavailable';

    return {
      status: results.every(({ status }) => status === 'fulfilled')
        ? 'ok'
        : 'unavailable',
      postgres: signal(0),
      redis: signal(1),
      storage: signal(2),
    };
  }
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @ApiOkResponse({
    description: 'Readiness signals for PostgreSQL, Redis and object storage',
  })
  async readiness(@Res({ passthrough: true }) response: Response) {
    const health = await this.health.readiness();
    response.setHeader('Cache-Control', 'no-store');
    if (health.status !== 'ok') response.status(503);
    return health;
  }
}

@Module({
  imports: [JobsModule, StorageModule],
  providers: [HealthService],
  controllers: [HealthController],
})
export class HealthModule {}
