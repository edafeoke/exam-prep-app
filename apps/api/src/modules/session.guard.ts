import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { userRoles, type SessionUser } from '@exam-prep/shared-types';
import type { Request } from 'express';
import { z } from 'zod';

export type AuthenticatedRequest = Request & { user: SessionUser };

const claimsSchema = z.object({ sub: z.uuid(), role: z.enum(userRoles) });

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer '))
      throw new UnauthorizedException('Sign in required');
    try {
      const claims = claimsSchema.parse(
        await this.jwt.verifyAsync(header.slice(7)),
      );
      request.user = { id: claims.sub, role: claims.role };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}

/** A signed-in administrator. Use instead of SessionGuard on admin routes. */
@Injectable()
export class AdminGuard extends SessionGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.user.role !== 'ADMIN')
      throw new ForbiddenException('Administrator role required');
    return true;
  }
}
