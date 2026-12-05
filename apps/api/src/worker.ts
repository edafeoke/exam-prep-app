import 'reflect-metadata';
import {
  Injectable,
  Logger,
  Module,
  type OnModuleDestroy,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Worker } from 'bullmq';
import {
  foundationQueue,
  smokeJob,
  type SmokePayload,
} from './jobs/jobs.service';
import { redisOptions } from './jobs/redis-options';

@Injectable()
class FoundationWorker implements OnModuleDestroy {
  private readonly logger = new Logger(FoundationWorker.name);
  private readonly worker = new Worker<
    SmokePayload,
    SmokePayload,
    typeof smokeJob
  >(
    foundationQueue,
    async ({ name, data }) => {
      if (name !== smokeJob || typeof data.nonce !== 'string') {
        throw new Error('Unsupported background job');
      }
      return { nonce: data.nonce };
    },
    { connection: { ...redisOptions(), maxRetriesPerRequest: null } },
  );

  constructor() {
    this.worker.on('error', (error) => this.logger.error(error.message));
  }

  async onModuleDestroy() {
    await this.worker.close();
  }
}

@Module({ providers: [FoundationWorker] })
class WorkerModule {}

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
}

void bootstrap().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
