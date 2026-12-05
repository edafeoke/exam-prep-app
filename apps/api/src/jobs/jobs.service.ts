import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Queue, QueueEvents } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { redisOptions } from './redis-options';

export const foundationQueue = 'exam-prep-foundation';
export const smokeJob = 'smoke';
export type SmokePayload = { nonce: string };

@Injectable()
export class JobsService implements OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private readonly queue = new Queue<
    SmokePayload,
    SmokePayload,
    typeof smokeJob,
    SmokePayload,
    SmokePayload,
    typeof smokeJob
  >(foundationQueue, {
    connection: {
      ...redisOptions(),
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    },
    defaultJobOptions: { removeOnComplete: 25, removeOnFail: 25 },
  });

  constructor() {
    this.queue.on('error', (error) => this.logger.error(error.message));
  }

  async checkRedis() {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        this.queue.client.then((connection) => connection.info()),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error('Redis probe timed out')),
            3000,
          );
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
  }

  async runSmokeJob() {
    const connection = redisOptions();
    const events = new QueueEvents(foundationQueue, { connection });
    events.on('error', (error) => this.logger.error(error.message));
    try {
      await events.waitUntilReady();
      const nonce = randomUUID();
      const job = await this.queue.add(smokeJob, { nonce });
      const result = await job.waitUntilFinished(events, 10000);
      if (result.nonce !== nonce)
        throw new Error('Worker returned an unexpected result');
      return { jobId: job.id, processed: true };
    } finally {
      await events.close();
    }
  }

  async onModuleDestroy() {
    await this.queue.close();
  }
}
