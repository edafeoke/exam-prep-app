import { randomUUID } from 'node:crypto';
import {
  type ArgumentMetadata,
  ArgumentsHost,
  BadRequestException,
  Catch,
  type CallHandler,
  type ExceptionFilter,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  type NestInterceptor,
  type PipeTransform,
} from '@nestjs/common';
import type { ApiFailure } from '@exam-prep/shared-types';
import type { NextFunction, Request, Response } from 'express';
import { map } from 'rxjs';
import { ApiBody, type ApiBodyOptions } from '@nestjs/swagger';
import { z, type ZodType } from 'zod';

const logger = new Logger('HTTP');

export function requestMetadata(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const requestId = randomUUID();
  response.setHeader('X-Request-Id', requestId);
  const started = performance.now();
  response.once('finish', () => {
    logger.log(
      `${request.method} ${request.path} ${response.statusCode} ${Math.round(
        performance.now() - started,
      )}ms ${requestId}`,
    );
  });
  next();
}

@Injectable()
export class ResponseEnvelope implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((data: unknown) => ({ data })));
  }
}

type OpenApiBodySchema = Extract<ApiBodyOptions, { schema: unknown }>['schema'];

export function ApiContractBody(schema: ZodType) {
  // Zod's return type covers all JSON Schema dialects. This conversion emits OpenAPI 3.0.
  const body = z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input' });
  return ApiBody({ schema: body as OpenApiBodySchema });
}

export function contractDto<T>(schema: ZodType<T>) {
  class Dto {
    static readonly contract = schema;
  }
  return Dto as unknown as {
    new (): T & object;
    readonly contract: ZodType<T>;
  };
}

export class GlobalContractPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    const dto = metadata.metatype as { contract?: ZodType } | undefined;
    return dto?.contract
      ? new ContractPipe(dto.contract).transform(value)
      : value;
  }
}

export class ContractPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid request',
        details: result.error.issues.map(
          ({ path, message }) => `${path.join('.')}: ${message}`,
        ),
      });
    }
    return result.data;
  }
}

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const body = error instanceof HttpException ? error.getResponse() : null;
    const requestId = String(
      response.getHeader('X-Request-Id') ?? randomUUID(),
    );
    const info =
      typeof body === 'object' && body
        ? (body as Partial<ApiFailure['error']>)
        : {};
    if (status >= 500)
      logger.error(
        `Request failed (${requestId})`,
        error instanceof Error
          ? error.stack?.split('\n').slice(1).join('\n')
          : undefined,
      );
    const payload: ApiFailure = {
      error: {
        code: info.code ?? HttpStatus[status] ?? 'HTTP_ERROR',
        message:
          info.message ??
          (typeof body === 'string' ? body : 'Unexpected server error'),
        requestId,
        ...(info.details ? { details: info.details } : {}),
      },
    };
    response.status(status).json(payload);
  }
}
