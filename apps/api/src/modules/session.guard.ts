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
import { PrismaService } from '../database/prisma.service';

export type AuthenticatedRequest = Request & { user: SessionUser };

const claimsSchema = z.object({
  sub: z.uuid(),
  role: z.enum(userRoles),
  tfa: z.boolean().optional(),
  mobileSession: z.uuid().optional(),
});

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly database: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer '))
      throw new UnauthorizedException('Sign in required');
    try {
      const claims = claimsSchema.parse(
        await this.jwt.verifyAsync(header.slice(7)),
      );
      if (claims.mobileSession) {
        const session = await this.database.refreshToken.findFirst({
          where: {
            id: claims.mobileSession,
            userId: claims.sub,
            client: 'mobile',
            revokedAt: null,
            user: { deletedAt: null, mobileDeviceHash: { not: null } },
          },
          select: { id: true },
        });
        if (!session) throw new UnauthorizedException('Mobile session ended');
      }
      request.user = {
        id: claims.sub,
        role: claims.role,
        twoFactor: claims.tfa === true,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}

/**
 * A signed-in administrator whose session passed two-factor authentication.
 * Use instead of SessionGuard on admin routes.
 */
@Injectable()
export class AdminGuard extends SessionGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.user.role !== 'ADMIN')
      throw new ForbiddenException('Administrator role required');
    if (!request.user.twoFactor)
      throw new ForbiddenException(
        'Two-factor authentication is required for administrators',
      );
    return true;
  }
}
