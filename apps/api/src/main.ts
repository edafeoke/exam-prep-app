import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import {
  GlobalContractPipe,
  HttpErrorFilter,
  requestMetadata,
  ResponseEnvelope,
} from './common/http';
import { readEnvironment, websiteUrl } from './config/environment';

async function bootstrap() {
  const env = readEnvironment();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Paystack signs the exact request bytes; the webhook needs them as sent.
    rawBody: true,
  });
  // nginx (VPS) and Vercel each sit one hop in front of the API. Trusting that
  // hop makes @Ip() the student's address, so sign-in rate limits are per user.
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api/v1');
  app.use(requestMetadata);
  app.use(
    helmet(
      env.APP_ENV === 'production'
        ? {}
        : {
            contentSecurityPolicy: {
              directives: { upgradeInsecureRequests: null },
            },
          },
    ),
  );
  // The website's payment pages call the API from the browser; it may live
  // on a different address from the admin.
  app.enableCors({
    origin: [
      ...new Set([new URL(env.ADMIN_URL).origin, new URL(websiteUrl(env)).origin]),
    ],
    methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['X-Request-Id'],
  });
  app.useGlobalPipes(new GlobalContractPipe());
  app.useGlobalFilters(new HttpErrorFilter());
  app.useGlobalInterceptors(new ResponseEnvelope());
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('Exam Noble API')
    .setDescription('Local-first exam preparation foundation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );

  const port =
    process.env.VERCEL && process.env.PORT
      ? Number(process.env.PORT)
      : env.API_PORT;
  await app.listen(port, env.API_HOST);
  Logger.log(`API listening on ${env.API_HOST}:${port}`, 'Bootstrap');
}

void bootstrap().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
