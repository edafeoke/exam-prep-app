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
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  examSlugs,
  type AccountProfile,
  type ExamSlug,
} from '@exam-prep/shared-types';
import {
  accountDeletionSchema,
  accountRegistrationSchema,
  accountSignInSchema,
  authorizeSchema,
  emailOnlySchema,
  oneTimeTokenSchema,
  passwordResetSchema,
  refreshTokenSchema,
  tokenExchangeSchema,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../../common/http';
import { websiteUrl } from '../../config/environment';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { SessionGuard, type AuthenticatedRequest } from '../session.guard';
import { StudentAuthAttempts } from '../student-auth-rate-limit';
import {
  hashStudentPassword,
  verifyStudentPassword,
} from '../student-password';
import { passwordResetEmail, verificationEmail } from './emails';
import { Mailer } from './mailer';
import { Sessions } from './sessions';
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
class ExchangeDto extends contractDto(tokenExchangeSchema) {}
class DeletionDto extends contractDto(accountDeletionSchema) {}

const hour = 60 * 60 * 1000;
const verifyLifetime = 48 * hour;
const resetLifetime = hour;
const codeLifetime = 60 * 1000;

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
    return this.sessions.start(user, input.client);
  }

  async signIn(input: SignInDto, ip: string) {
    await this.attempts.limit('account-ip', ip, 20, 300);
    await this.attempts.limit('account-email', input.email, 8, 300);
    const user = await this.database.user.findUnique({
      where: { email: input.email },
      select: { id: true, role: true, passwordHash: true, deletedAt: true },
    });
    // Always run the hash, so a missing account takes as long as a wrong password.
    const valid = await verifyStudentPassword(
      input.password,
      user?.passwordHash ?? null,
    );
    if (!user || !valid || user.deletedAt)
      throw new UnauthorizedException('Email or password is incorrect');
    return this.sessions.start({ id: user.id, role: user.role }, input.client);
  }

  async profile(userId: string): Promise<AccountProfile> {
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
      select: { id: true, deletedAt: true, passwordHash: true },
    });
    if (user && !user.deletedAt && user.passwordHash) {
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
    return this.sessions.start(
      { id: row.user.id, role: row.user.role },
      'mobile',
    );
  }

  /**
   * Deletes the account: personal details and sign-in data are removed.
   * Payment records stay, without the person's details, as financial records.
   */
  async deleteAccount(userId: string, password: string) {
    const user = await this.database.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true, deletedAt: true },
    });
    if (!user || user.deletedAt) throw new UnauthorizedException();
    if (!(await verifyStudentPassword(password, user.passwordHash)))
      throw new UnauthorizedException('That password is incorrect');
    await this.database.$transaction([
      this.database.user.update({
        where: { id: userId },
        data: {
          email: null,
          phone: null,
          passwordHash: null,
          studentCode: null,
          emailVerifiedAt: null,
          deletedAt: new Date(),
        },
      }),
      this.database.userProfile.updateMany({
        where: { userId },
        data: { nickname: 'Deleted account', leaderboardOptIn: false },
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
    purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD',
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

  private async useToken(
    token: string,
    purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD',
  ) {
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
    return this.sessions.refresh(input.refreshToken);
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
    return this.accounts.profile(request.user.id);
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
    return this.accounts.deleteAccount(request.user.id, input.password);
  }
}

@Module({
  providers: [AccountsService, Sessions, Mailer],
  controllers: [AccountsController],
  exports: [Sessions],
})
export class AccountsModule {}
