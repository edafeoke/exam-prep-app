import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { JobsModule } from './jobs.module';
import { JobsService } from './jobs.service';

async function run() {
  const app = await NestFactory.createApplicationContext(JobsModule, {
    logger: ['error', 'warn'],
  });
  try {
    console.log(JSON.stringify(await app.get(JobsService).runSmokeJob()));
  } finally {
    await app.close();
  }
}

void run().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
