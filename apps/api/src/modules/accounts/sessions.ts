import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthSession, SessionUser } from '@exam-prep/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { hashSecret, newSecret, sameHash, splitRefreshToken } from './tokens';

type SessionClient = 'web' | 'mobile';

const accessLifetimeSeconds = 15 * 60;
const refreshLifetimeDays: Record<SessionClient, number> = {
  web: 30,
  mobile: 90,
};
const day = 24 * 60 * 60 * 1000;

/**
 * Issues short access tokens and rotating refresh tokens. A refresh token
 * works once; presenting a used one means it was copied, so every token in
 * its family is revoked and that device must sign in again.
 */
@Injectable()
export class Sessions {
  constructor(
    private readonly database: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  start(
    user: SessionUser,
    client: 'web',
    familyId: string = randomUUID(),
    twoFactor = false,
  ) {
    return this.issue(this.database, user, client, familyId, twoFactor);
  }

  async startMobile(user: SessionUser, deviceSecret: string) {
    const mobileDeviceHash = hashSecret(deviceSecret);
    try {
      return await this.database.$transaction(async (tx) => {
        const bound = await tx.user.updateMany({
          where: {
            id: user.id,
            role: 'STUDENT',
            deletedAt: null,
            OR: [{ mobileDeviceHash: null }, { mobileDeviceHash }],
          },
          data: { mobileDeviceHash },
        });
        if (!bound.count)
          throw new ConflictException(
            'This account is linked to another phone. Contact Exam Noble support if you replaced it.',
          );
        return this.issue(tx, user, 'mobile', randomUUID(), false);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'This phone is linked to another account. Sign in with that account or contact Exam Noble support.',
        );
      throw error;
    }
  }

  private async issue(
    database: Prisma.TransactionClient,
    user: SessionUser,
    client: SessionClient,
    familyId: string,
    twoFactor: boolean,
  ): Promise<AuthSession> {
    const secret = newSecret();
    const row = await database.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        client,
        tokenHash: hashSecret(secret),
        expiresAt: new Date(Date.now() + refreshLifetimeDays[client] * day),
        twoFactor,
      },
      select: { id: true, expiresAt: true },
    });
    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        role: user.role,
        ...(twoFactor && { tfa: true }),
        ...(client === 'mobile' && { mobileSession: row.id }),
      },
      { expiresIn: accessLifetimeSeconds },
    );
    return {
      accessToken,
      accessTokenExpiresIn: accessLifetimeSeconds,
      refreshToken: `${row.id}.${secret}`,
      refreshTokenExpiresAt: row.expiresAt.toISOString(),
      user: { id: user.id, role: user.role, twoFactor },
    };
  }

  async refresh(token: string, deviceSecret?: string): Promise<AuthSession> {
    const parts = splitRefreshToken(token);
    const invalid = new UnauthorizedException(
      'Your session has ended. Sign in again.',
    );
    if (!parts) throw invalid;
    const row = await this.database.refreshToken.findUnique({
      where: { id: parts.id },
      include: {
        user: { select: { id: true, role: true, deletedAt: true } },
      },
    });
    if (!row || !sameHash(row.tokenHash, hashSecret(parts.secret)))
      throw invalid;
    if (row.revokedAt || row.expiresAt <= new Date() || row.user.deletedAt)
      throw invalid;
    const client = row.client === 'mobile' ? 'mobile' : 'web';
    const next = await this.database.$transaction(async (tx) => {
      if (client === 'mobile') {
        if (!deviceSecret) return null;
        const mobileDeviceHash = hashSecret(deviceSecret);
        // Write under the same user lock as linking and support resets.
        const bound = await tx.user.updateMany({
          where: { id: row.userId, mobileDeviceHash, deletedAt: null },
          data: { mobileDeviceHash },
        });
        if (!bound.count) return null;
      }
      const claimed = await tx.refreshToken.updateMany({
        where: { id: row.id, usedAt: null, revokedAt: null },
        data: { usedAt: new Date() },
      });
      if (!claimed.count) {
        await this.revokeFamily(row.familyId, tx);
        return null;
      }
      return this.issue(tx, row.user, client, row.familyId, row.twoFactor);
    });
    if (!next) throw invalid;
    return next;
  }

  /** Clears the phone link after support has confirmed the student's identity. */
  async resetMobileDevice(userId: string, actorId: string, reason: string) {
    await this.database.$transaction(async (tx) => {
      const student = await tx.user.updateMany({
        where: { id: userId, role: 'STUDENT', deletedAt: null },
        data: { mobileDeviceHash: null },
      });
      if (!student.count) throw new NotFoundException('Student not found');
      const revokedAt = new Date();
      await tx.refreshToken.updateMany({
        where: { userId, client: 'mobile', revokedAt: null },
        data: { revokedAt },
      });
      await tx.authorizationCode.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: revokedAt },
      });
      await tx.pushDevice.deleteMany({ where: { userId } });
      await tx.auditLog.create({
        data: { actorId, action: 'student.mobile-device.reset', target: userId, metadata: { reason } },
      });
    });
    return { reset: true };
  }

  /** Signs one device out. Unknown tokens are ignored. */
  async end(token: string) {
    const parts = splitRefreshToken(token);
    if (!parts) return;
    const row = await this.database.refreshToken.findUnique({
      where: { id: parts.id },
      select: { familyId: true, tokenHash: true },
    });
    if (row && sameHash(row.tokenHash, hashSecret(parts.secret)))
      await this.revokeFamily(row.familyId);
  }

  /**
   * Signs a user out everywhere, for example after a password reset. Pass
   * `except` to keep the family of the sign-in making the change.
   */
  async endAll(userId: string, except?: string) {
    await this.database.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(except && { familyId: { not: except } }),
      },
      data: { revokedAt: new Date() },
    });
  }

  /** The family of a refresh token, if it is valid. */
  async familyOf(token: string) {
    const parts = splitRefreshToken(token);
    if (!parts) return null;
    const row = await this.database.refreshToken.findUnique({
      where: { id: parts.id },
      select: { familyId: true, tokenHash: true, userId: true },
    });
    return row && sameHash(row.tokenHash, hashSecret(parts.secret)) ? row : null;
  }

  private async revokeFamily(familyId: string, database: Prisma.TransactionClient = this.database) {
    await database.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
