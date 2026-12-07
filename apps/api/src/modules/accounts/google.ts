import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { SignInProviders, SignInResult } from '@exam-prep/shared-types';
import type { googleRegistrationSchema, googleSignInSchema } from '@exam-prep/validation';
import type { z } from 'zod';
import { readEnvironment, websiteUrl } from '../../config/environment';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { StudentAuthAttempts } from '../student-auth-rate-limit';
import { Sessions } from './sessions';

const googleIssuers = ['https://accounts.google.com', 'accounts.google.com'];
const ticketAudience = 'exam-noble:google-ticket';

export interface GoogleProfile {
  subject: string;
  email: string;
  name: string;
}

export type FinishSignIn = (
  user: { id: string; role: 'STUDENT' | 'ADMIN'; twoFactorEnabledAt: Date | null },
  client: 'web' | 'mobile',
) => Promise<SignInResult>;

/**
 * Google sign-in (OpenID Connect, authorization code + PKCE). The website
 * sends people to Google and passes the returned code here; the API swaps
 * it for an ID token directly with Google, over TLS, using the client
 * secret, so the token's contents can be trusted (OIDC Core 3.1.3.7).
 */
@Injectable()
export class GoogleSignIn {
  constructor(
    private readonly database: PrismaService,
    private readonly jwt: JwtService,
    private readonly sessions: Sessions,
    private readonly attempts: StudentAuthAttempts,
  ) {}

  providers(): SignInProviders {
    const env = readEnvironment();
    return {
      google:
        env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
          ? { clientId: env.GOOGLE_CLIENT_ID, redirectUri: this.redirectUri() }
          : null,
    };
  }

  /** Google returns people here; it must match the Google Cloud setting. */
  redirectUri() {
    return `${websiteUrl()}/auth/google/callback`;
  }

  async signIn(
    input: z.output<typeof googleSignInSchema>,
    ip: string,
    finish: FinishSignIn,
  ): Promise<SignInResult> {
    await this.attempts.limit('google-ip', ip, 30, 300);
    const profile = await this.exchange(input);
    const identity = await this.database.signInIdentity.findUnique({
      where: { provider_subject: { provider: 'google', subject: profile.subject } },
      select: {
        user: {
          select: { id: true, role: true, deletedAt: true, twoFactorEnabledAt: true },
        },
      },
    });
    if (identity && !identity.user.deletedAt)
      return finish(identity.user, input.client);

    // Google has confirmed the address, so an account with the same email
    // is the same person: link it.
    const existing = await this.database.user.findUnique({
      where: { email: profile.email },
      select: {
        id: true,
        role: true,
        deletedAt: true,
        emailVerifiedAt: true,
        twoFactorEnabledAt: true,
      },
    });
    if (existing && !existing.deletedAt) {
      await this.database.$transaction([
        this.database.signInIdentity.deleteMany({
          where: { provider: 'google', subject: profile.subject },
        }),
        this.database.signInIdentity.create({
          data: {
            userId: existing.id,
            provider: 'google',
            subject: profile.subject,
            email: profile.email,
          },
        }),
        // Nobody had proved they own this address. Whoever set the password
        // may not be the owner (someone can sign up with another person's
        // email), so the password and its sign-ins end; the owner can add a
        // password later through "Forgot password".
        ...(existing.emailVerifiedAt
          ? []
          : [
              this.database.user.update({
                where: { id: existing.id },
                data: { emailVerifiedAt: new Date(), passwordHash: null },
              }),
              this.database.refreshToken.updateMany({
                where: { userId: existing.id, revokedAt: null },
                data: { revokedAt: new Date() },
              }),
            ]),
      ]);
      return finish(existing, input.client);
    }

    return {
      kind: 'new-account',
      ticket: await this.jwt.signAsync(
        { sub: profile.subject, email: profile.email, name: profile.name },
        { audience: ticketAudience, expiresIn: '15m' },
      ),
      email: profile.email,
      name: profile.name,
    };
  }

  /** A new student account from a Google ticket, with the chosen exam. */
  async register(input: z.output<typeof googleRegistrationSchema>) {
    const profile = await this.readTicket(input.ticket);
    let user: { id: string; role: 'STUDENT' | 'ADMIN' };
    try {
      user = await this.database.user.create({
        data: {
          email: profile.email,
          emailVerifiedAt: new Date(),
          role: 'STUDENT',
          examSlug: input.exam,
          profile: { create: { nickname: input.name } },
          identities: {
            create: {
              provider: 'google',
              subject: profile.subject,
              email: profile.email,
            },
          },
        },
        select: { id: true, role: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'An account with this email already exists. Sign in instead.',
        );
      throw error;
    }
    return {
      kind: 'session' as const,
      ...(await this.sessions.start(user, input.client)),
    };
  }

  async readTicket(ticket: string): Promise<GoogleProfile> {
    try {
      const claims = await this.jwt.verifyAsync<{
        sub: string;
        email: string;
        name: string;
      }>(ticket, { audience: ticketAudience });
      return { subject: claims.sub, email: claims.email, name: claims.name };
    } catch {
      throw new BadRequestException(
        'Your Google sign-in has expired. Continue with Google again.',
      );
    }
  }

  private async exchange(
    input: z.output<typeof googleSignInSchema>,
  ): Promise<GoogleProfile> {
    const env = readEnvironment();
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
      throw new NotFoundException('Google sign-in isn’t available');
    if (input.redirectUri !== this.redirectUri())
      throw new BadRequestException('Unknown return address');
    const tokenUrl =
      env.APP_ENV !== 'production' && env.GOOGLE_TOKEN_URL
        ? env.GOOGLE_TOKEN_URL
        : 'https://oauth2.googleapis.com/token';
    let body: { id_token?: unknown };
    try {
      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: input.code,
          code_verifier: input.codeVerifier,
          redirect_uri: input.redirectUri,
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      body = (await response.json()) as { id_token?: unknown };
      if (!response.ok) throw new UnauthorizedException();
    } catch (error) {
      if (error instanceof UnauthorizedException)
        throw new UnauthorizedException(
          'Google sign-in didn’t finish. Try again.',
        );
      throw new ServiceUnavailableException(
        'We couldn’t reach Google. Try again in a moment.',
      );
    }
    const claims = readIdToken(body.id_token);
    const now = Math.floor(Date.now() / 1000);
    if (
      !claims ||
      !googleIssuers.includes(String(claims.iss)) ||
      claims.aud !== env.GOOGLE_CLIENT_ID ||
      typeof claims.exp !== 'number' ||
      claims.exp < now ||
      claims.nonce !== input.nonce ||
      typeof claims.sub !== 'string' ||
      typeof claims.email !== 'string'
    )
      throw new UnauthorizedException('Google sign-in didn’t finish. Try again.');
    if (claims.email_verified !== true && claims.email_verified !== 'true')
      throw new UnauthorizedException(
        'Google hasn’t verified this account’s email. Use another account.',
      );
    const email = claims.email.trim().toLowerCase();
    const name =
      typeof claims.name === 'string' && claims.name.trim().length >= 2
        ? claims.name.trim().slice(0, 40)
        : email.split('@')[0]!.slice(0, 40);
    return { subject: claims.sub, email, name };
  }
}

/** The claims of an ID token received straight from Google's token endpoint. */
export function readIdToken(token: unknown): Record<string, unknown> | null {
  if (typeof token !== 'string') return null;
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const claims: unknown = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    );
    return claims && typeof claims === 'object'
      ? (claims as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
