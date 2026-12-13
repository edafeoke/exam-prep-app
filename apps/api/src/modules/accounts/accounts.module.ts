import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  Injectable,
  Ip,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  examSlugs,
  signInProviders,
  type AccountProfile,
  type ExamSlug,
  type SignInProvider,
  type SignInResult,
} from '@exam-prep/shared-types';
import {
  accountDeletionSchema,
  accountRegistrationSchema,
  accountSignInSchema,
  authorizeSchema,
  emailOnlySchema,
  mobileDeviceResetSchema,
  oneTimeTokenSchema,
  passwordResetSchema,
  refreshTokenSchema,
  tokenExchangeSchema,
  twoFactorVerifySchema,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../../common/http';
import { websiteUrl } from '../../config/environment';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AdminGuard, SessionGuard, type AuthenticatedRequest } from '../session.guard';
import { StudentAuthAttempts } from '../student-auth-rate-limit';
import {
  hashStudentPassword,
  verifyStudentPassword,
} from '../student-password';
import {
  AdminAccessService,
  AdminTeamController,
  SignInMethodsController,
} from './admin-access';
import { passwordResetEmail, verificationEmail } from './emails';
import { GoogleSignIn } from './google';
import { Mailer } from './mailer';
import { Sessions } from './sessions';
import { matchTotp, openSecret } from './two-factor';
import {
  appClientId,
  appRedirectUris,
  hashSecret,
  isPkceVerifier,
  newSecret,
  pkceChallenge,
  sameHash,
} from './tokens';

class RegisterDto extends contractDto(accountRegistrationSchema) {}
class SignInDto extends contractDto(accountSignInSchema) {}
class RefreshDto extends contractDto(refreshTokenSchema) {}
class EmailDto extends contractDto(emailOnlySchema) {}
class TokenDto extends contractDto(oneTimeTokenSchema) {}
class ResetDto extends contractDto(passwordResetSchema) {}
class AuthorizeDto extends contractDto(authorizeSchema) {}
class ResetMobileDeviceDto extends contractDto(mobileDeviceResetSchema) {}
class ExchangeDto extends contractDto(tokenExchangeSchema) {}
class DeletionDto extends contractDto(accountDeletionSchema) {}
class TwoFactorVerifyDto extends contractDto(twoFactorVerifySchema) {}

const hour = 60 * 60 * 1000;
const verifyLifetime = 48 * hour;
const resetLifetime = hour;
const codeLifetime = 60 * 1000;
const twoFactorLifetime = 5 * 60 * 1000;
type TokenPurpose = 'VERIFY_EMAIL' | 'RESET_PASSWORD' | 'TWO_FACTOR';

@Injectable()
export class AccountsService {
  constructor(
    private readonly database: PrismaService,
    private readonly sessions: Sessions,
    private readonly mailer: Mailer,
    private readonly attempts: StudentAuthAttempts,
  ) {}

  /** A new student account. The exam is fixed here and can't change later. */
  async register(input: RegisterDto, ip: string) {
    await this.attempts.limit('account-register', ip, 8, 900);
    const passwordHash = await hashStudentPassword(input.password);
    let user: { id: string; role: 'STUDENT' | 'ADMIN' };
    try {
      user = await this.database.user.create({
        data: {
          email: input.email,
          passwordHash,
          role: 'STUDENT',
          examSlug: input.exam,
          profile: { create: { nickname: input.name } },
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
    await this.sendVerification(user.id, input.email, input.name);
    return {
      kind: 'session' as const,
      ...(await this.sessions.start(user, input.client)),
    };
  }

  async signIn(input: SignInDto, ip: string) {
    await this.attempts.limit('account-ip', ip, 20, 300);
    await this.attempts.limit('account-email', input.email, 8, 300);
    const user = await this.database.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        role: true,
        passwordHash: true,
        deletedAt: true,
        twoFactorEnabledAt: true,
      },
    });
    // Always run the hash, so a missing account takes as long as a wrong password.
    const valid = await verifyStudentPassword(
      input.password,
      user?.passwordHash ?? null,
    );
    if (!user || !valid || user.deletedAt)
      throw new UnauthorizedException('Email or password is incorrect');
    return this.finishSignIn(user, input.client);
  }

  /**
   * After the password (or Google) is accepted: admins with two-factor
   * authentication get a short-lived challenge for their code instead of a
   * session. Admins without it get a session that can only set it up.
   */
  async finishSignIn(
    user: {
      id: string;
      role: 'STUDENT' | 'ADMIN';
      twoFactorEnabledAt: Date | null;
    },
    client: 'web',
  ): Promise<SignInResult> {
    if (user.role === 'ADMIN' && user.twoFactorEnabledAt)
      return {
        kind: 'two-factor',
        challenge: await this.issueToken(
          user.id,
          'TWO_FACTOR',
          twoFactorLifetime,
        ),
      };
    return {
      kind: 'session',
      ...(await this.sessions.start({ id: user.id, role: user.role }, client)),
    };
  }

  /** Second step of an admin sign-in: the authenticator or a backup code. */
  async verifyTwoFactor(input: TwoFactorVerifyDto, ip: string) {
    await this.attempts.limit('two-factor-ip', ip, 30, 300);
    const row = await this.database.authToken.findUnique({
      where: { tokenHash: hashSecret(input.challenge) },
      select: {
        id: true,
        userId: true,
        purpose: true,
        usedAt: true,
        expiresAt: true,
      },
    });
    const expired = new UnauthorizedException(
      'This sign-in has expired. Sign in again.',
    );
    if (
      !row ||
      row.purpose !== 'TWO_FACTOR' ||
      row.usedAt ||
      row.expiresAt <= new Date()
    )
      throw expired;
    // Five tries per sign-in, then the password is needed again.
    await this.attempts.limit('two-factor', row.id, 5, 300);
    const user = await this.database.user.findUnique({
      where: { id: row.userId },
      select: { id: true, role: true, deletedAt: true },
    });
    if (!user || user.deletedAt) throw expired;
    if (!(await this.checkSecondFactor(user.id, input.code)))
      throw new UnauthorizedException('That code isn’t right. Try again.');
    const claimed = await this.database.authToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw expired;
    return {
      kind: 'session' as const,
      ...(await this.sessions.start(
        { id: user.id, role: user.role },
        input.client,
        undefined,
        true,
      )),
    };
  }

  /**
   * Accepts a current authenticator code (each code once) or an unused
   * backup code (which is then spent).
   */
  async checkSecondFactor(userId: string, code: string) {
    const user = await this.database.user.findUnique({
      where: { id: userId },
      select: {
        twoFactorSecret: true,
        twoFactorEnabledAt: true,
        twoFactorLastStep: true,
      },
    });
    if (!user?.twoFactorSecret || !user.twoFactorEnabledAt) return false;
    if (/^\d{6}$/.test(code)) {
      const step = matchTotp(
        openSecret(user.twoFactorSecret),
        code,
        user.twoFactorLastStep,
      );
      if (step === null) return false;
      // Record the step only if nobody else used this or a later one first.
      const saved = await this.database.user.updateMany({
        where: {
          id: userId,
          OR: [
            { twoFactorLastStep: null },
            { twoFactorLastStep: { lt: step } },
          ],
        },
        data: { twoFactorLastStep: step },
      });
      return saved.count === 1;
    }
    const spent = await this.database.twoFactorBackupCode.updateMany({
      where: { userId, codeHash: hashSecret(code), usedAt: null },
      data: { usedAt: new Date() },
    });
    return spent.count === 1;
  }

  async profile(
    userId: string,
    twoFactorPassed = false,
  ): Promise<AccountProfile> {
    const user = await this.database.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        email: true,
        emailVerifiedAt: true,
        examSlug: true,
        createdAt: true,
        deletedAt: true,
        passwordHash: true,
        isOwner: true,
        twoFactorEnabledAt: true,
        identities: { select: { provider: true } },
        profile: { select: { nickname: true } },
      },
    });
    if (!user || user.deletedAt)
      throw new UnauthorizedException('Your session has ended. Sign in again.');
    return {
      id: user.id,
      role: user.role,
      name: user.profile?.nickname ?? 'Student',
      email: user.email,
      emailVerified: Boolean(user.emailVerifiedAt),
      exam: (examSlugs as readonly string[]).includes(user.examSlug ?? '')
        ? (user.examSlug as ExamSlug)
        : null,
      createdAt: user.createdAt.toISOString(),
      hasPassword: Boolean(user.passwordHash),
      signInMethods: [
        ...new Set(
          user.identities
            .map(({ provider }) => provider)
            .filter((provider): provider is SignInProvider =>
              (signInProviders as readonly string[]).includes(provider),
            ),
        ),
      ],
      ...(user.role === 'ADMIN' && {
        isOwner: user.isOwner,
        twoFactorEnabled: Boolean(user.twoFactorEnabledAt),
        twoFactorPassed,
      }),
    };
  }

  async resendVerification(userId: string) {
    await this.attempts.limit('verify-resend', userId, 5, 3600);
    const account = await this.profile(userId);
    if (account.emailVerified || !account.email) return { sent: false };
    return {
      sent: await this.sendVerification(userId, account.email, account.name),
    };
  }

  async verifyEmail(token: string) {
    const row = await this.useToken(token, 'VERIFY_EMAIL');
    await this.database.user.update({
      where: { id: row.userId },
      data: { emailVerifiedAt: new Date() },
    });
    return { verified: true };
  }

  /** Always answers the same way, so it can't reveal who has an account. */
  async forgotPassword(email: string, ip: string) {
    await this.attempts.limit('reset-ip', ip, 10, 900);
    await this.attempts.limit('reset-email', email, 3, 900);
    const user = await this.database.user.findUnique({
      where: { email },
      select: { id: true, deletedAt: true },
    });
    // Accounts made with Google can use this to add a password.
    if (user && !user.deletedAt) {
      const token = await this.issueToken(
        user.id,
        'RESET_PASSWORD',
        resetLifetime,
      );
      await this.mailer.send(
        passwordResetEmail(
          email,
          `${websiteUrl()}/reset-password?token=${encodeURIComponent(token)}`,
        ),
      );
    }
    return { sent: true };
  }

  async resetPassword(token: string, password: string) {
    const row = await this.useToken(token, 'RESET_PASSWORD');
    await this.database.user.update({
      where: { id: row.userId },
      data: {
        passwordHash: await hashStudentPassword(password),
        // Following the emailed link proves the address belongs to them.
        emailVerifiedAt: row.user.emailVerifiedAt ?? new Date(),
      },
    });
    await this.sessions.endAll(row.userId);
    return { reset: true };
  }

  /** Step 1 of the app sign-in: the website asks for a one-time code. */
  async authorize(userId: string, input: AuthorizeDto) {
    if (
      input.clientId !== appClientId ||
      !appRedirectUris.includes(input.redirectUri)
    )
      throw new BadRequestException('This app is not allowed to sign in here');
    const user = await this.database.user.findUnique({
      where: { id: userId },
      select: { role: true, deletedAt: true },
    });
    if (!user || user.deletedAt || user.role !== 'STUDENT')
      throw new ForbiddenException('Only student accounts can use the app');
    const code = newSecret();
    await this.database.authorizationCode.create({
      data: {
        userId,
        codeHash: hashSecret(code),
        clientId: input.clientId,
        redirectUri: input.redirectUri,
        codeChallenge: input.codeChallenge,
        expiresAt: new Date(Date.now() + codeLifetime),
      },
    });
    return { code };
  }

  /** Step 2: the app swaps the code and its PKCE verifier for a session. */
  async exchange(input: ExchangeDto, ip: string) {
    await this.attempts.limit('token-exchange', ip, 30, 300);
    const invalid = new BadRequestException(
      'The sign-in link has expired. Try signing in again.',
    );
    const row = await this.database.authorizationCode.findUnique({
      where: { codeHash: hashSecret(input.code) },
      include: { user: { select: { id: true, role: true, deletedAt: true } } },
    });
    if (!row || row.usedAt || row.expiresAt <= new Date()) throw invalid;
    // Spend the code before checking anything else: whoever presents it gets
    // one attempt, right or wrong, so a stolen code can't be retried.
    const claimed = await this.database.authorizationCode.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw invalid;
    if (
      !isPkceVerifier(input.codeVerifier) ||
      row.clientId !== input.clientId ||
      row.redirectUri !== input.redirectUri ||
      !sameHash(
        Buffer.from(row.codeChallenge).toString('hex'),
        Buffer.from(pkceChallenge(input.codeVerifier)).toString('hex'),
      ) ||
      row.user.deletedAt
    )
      throw invalid;
    return this.sessions.startMobile(
      { id: row.user.id, role: row.user.role },
      input.deviceSecret,
    );
  }

  /**
   * Deletes the account: personal details and sign-in data are removed.
   * Payment records stay, without the person's details, as financial records.
   */
  async deleteAccount(userId: string, input: DeletionDto) {
    const user = await this.database.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true, deletedAt: true, isOwner: true },
    });
    if (!user || user.deletedAt) throw new UnauthorizedException();
    if (user.isOwner)
      throw new ForbiddenException(
        'Hand ownership to another admin before deleting this account',
      );
    if (user.passwordHash) {
      if (
        !input.password ||
        !(await verifyStudentPassword(input.password, user.passwordHash))
      )
        throw new UnauthorizedException('That password is incorrect');
    } else if (input.confirm !== 'DELETE') {
      // Google-only accounts have no password: typing DELETE confirms.
      throw new BadRequestException('Type DELETE to confirm');
    }
    await this.database.$transaction([
      this.database.user.update({
        where: { id: userId },
        data: {
          email: null,
          phone: null,
          passwordHash: null,
          studentCode: null,
          mobileDeviceHash: null,
          emailVerifiedAt: null,
          deletedAt: new Date(),
        },
      }),
      this.database.userProfile.updateMany({
        where: { userId },
        data: {
          nickname: 'Deleted account',
          publicName: null,
          leaderboardOptIn: false,
        },
      }),
      // Study history is personal data too. Payments stay (accounting), and
      // friend challenges stay for the other player, under "Deleted account".
      this.database.userProgress.deleteMany({ where: { userId } }),
      this.database.bookmark.deleteMany({ where: { userId } }),
      this.database.studyPlan.deleteMany({ where: { userId } }),
      this.database.mockExamAttempt.deleteMany({ where: { userId } }),
      this.database.quizAttempt.deleteMany({ where: { userId } }),
      this.database.leaderboardEntry.deleteMany({ where: { userId } }),
      this.database.notification.deleteMany({ where: { userId } }),
      this.database.syncEvent.deleteMany({ where: { userId } }),
      this.database.authToken.deleteMany({ where: { userId } }),
      this.database.authorizationCode.deleteMany({ where: { userId } }),
      this.database.refreshToken.deleteMany({ where: { userId } }),
      this.database.signInIdentity.deleteMany({ where: { userId } }),
      this.database.twoFactorBackupCode.deleteMany({ where: { userId } }),
      this.database.user.update({
        where: { id: userId },
        data: { twoFactorSecret: null, twoFactorEnabledAt: null },
      }),
    ]);
    return { deleted: true };
  }

  private async sendVerification(userId: string, email: string, name: string) {
    const token = await this.issueToken(userId, 'VERIFY_EMAIL', verifyLifetime);
    return this.mailer.send(
      verificationEmail(
        email,
        name,
        `${websiteUrl()}/verify-email?token=${encodeURIComponent(token)}`,
      ),
    );
  }

  private async issueToken(
    userId: string,
    purpose: TokenPurpose,
    lifetime: number,
  ) {
    const token = newSecret();
    await this.database.authToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hashSecret(token),
        expiresAt: new Date(Date.now() + lifetime),
      },
    });
    return token;
  }

  private async useToken(token: string, purpose: TokenPurpose) {
    const row = await this.database.authToken.findUnique({
      where: { tokenHash: hashSecret(token) },
      include: { user: { select: { emailVerifiedAt: true, deletedAt: true } } },
    });
    const expired = new BadRequestException(
      'This link has expired or was already used. Ask for a new one.',
    );
    if (
      !row ||
      row.purpose !== purpose ||
      row.usedAt ||
      row.expiresAt <= new Date() ||
      row.user.deletedAt
    )
      throw expired;
    const claimed = await this.database.authToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw expired;
    return row;
  }
}

@ApiTags('Accounts')
@Controller('auth')
class AccountsController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly sessions: Sessions,
  ) {}

  @Post('register')
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(accountRegistrationSchema)
  register(@Body() input: RegisterDto, @Ip() ip: string) {
    return this.accounts.register(input, ip);
  }

  @Post('sign-in')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(accountSignInSchema)
  signIn(@Body() input: SignInDto, @Ip() ip: string) {
    return this.accounts.signIn(input, ip);
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(refreshTokenSchema)
  refresh(@Body() input: RefreshDto) {
    return this.sessions.refresh(input.refreshToken, input.deviceSecret);
  }

  @Post('sign-out')
  @HttpCode(200)
  @ApiContractBody(refreshTokenSchema)
  async signOut(@Body() input: RefreshDto) {
    await this.sessions.end(input.refreshToken);
    return { signedOut: true };
  }

  @Post('verify-email')
  @HttpCode(200)
  @ApiContractBody(oneTimeTokenSchema)
  verifyEmail(@Body() input: TokenDto) {
    return this.accounts.verifyEmail(input.token);
  }

  @Post('password/forgot')
  @HttpCode(200)
  @ApiContractBody(emailOnlySchema)
  forgot(@Body() input: EmailDto, @Ip() ip: string) {
    return this.accounts.forgotPassword(input.email, ip);
  }

  @Post('password/reset')
  @HttpCode(200)
  @ApiContractBody(passwordResetSchema)
  reset(@Body() input: ResetDto) {
    return this.accounts.resetPassword(input.token, input.password);
  }

  @Post('token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(tokenExchangeSchema)
  token(@Body() input: ExchangeDto, @Ip() ip: string) {
    return this.accounts.exchange(input, ip);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  me(@Req() request: AuthenticatedRequest) {
    return this.accounts.profile(request.user.id, request.user.twoFactor);
  }

  @Post('2fa/verify')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(twoFactorVerifySchema)
  verifyTwoFactor(@Body() input: TwoFactorVerifyDto, @Ip() ip: string) {
    return this.accounts.verifyTwoFactor(input, ip);
  }

  @Post('verify-email/resend')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  resend(@Req() request: AuthenticatedRequest) {
    return this.accounts.resendVerification(request.user.id);
  }

  @Post('authorize')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  @ApiContractBody(authorizeSchema)
  authorize(@Req() request: AuthenticatedRequest, @Body() input: AuthorizeDto) {
    return this.accounts.authorize(request.user.id, input);
  }

  @Post('me/delete')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  @ApiContractBody(accountDeletionSchema)
  remove(@Req() request: AuthenticatedRequest, @Body() input: DeletionDto) {
    return this.accounts.deleteAccount(request.user.id, input);
  }
}

@ApiTags('Accounts')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin/students')
class AdminStudentDevicesController {
  constructor(private readonly sessions: Sessions) {}

  @Post(':id/reset-mobile-device')
  @HttpCode(200)
  @ApiContractBody(mobileDeviceResetSchema)
  reset(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() input: ResetMobileDeviceDto,
  ) {
    return this.sessions.resetMobileDevice(id, request.user.id, input.reason);
  }
}

@Module({
  providers: [
    AccountsService,
    Sessions,
    Mailer,
    GoogleSignIn,
    AdminAccessService,
  ],
  controllers: [
    AccountsController,
    AdminStudentDevicesController,
    SignInMethodsController,
    AdminTeamController,
  ],
  exports: [Sessions],
})
export class AccountsModule {}
