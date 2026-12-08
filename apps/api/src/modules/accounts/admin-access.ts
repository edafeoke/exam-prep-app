import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  forwardRef,
  Get,
  Header,
  HttpCode,
  Inject,
  Injectable,
  Ip,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  AdminInviteCreated,
  AdminInviteDetails,
  AdminInviteSummary,
  AdminTeam,
  SignInResult,
  TwoFactorEnabled,
  TwoFactorSetup,
} from '@exam-prep/shared-types';
import {
  adminInviteAcceptSchema,
  adminInviteSchema,
  adminSetupSchema,
  googleRegistrationSchema,
  googleSignInSchema,
  oneTimeTokenSchema,
  ownerTransferSchema,
  twoFactorCodeSchema,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../../common/http';
import { websiteUrl } from '../../config/environment';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AdminGuard, SessionGuard, type AuthenticatedRequest } from '../session.guard';
import { StudentAuthAttempts } from '../student-auth-rate-limit';
import { hashStudentPassword } from '../student-password';
import { AccountsService } from './accounts.module';
import { adminInviteEmail } from './emails';
import { GoogleSignIn } from './google';
import { Mailer } from './mailer';
import { Sessions } from './sessions';
import { hashSecret, newSecret } from './tokens';
import {
  matchTotp,
  newBackupCodes,
  newTotpSecret,
  openSecret,
  otpauthUri,
  sealSecret,
} from './two-factor';

class SetupDto extends contractDto(adminSetupSchema) {}
class CodeDto extends contractDto(twoFactorCodeSchema) {}
class InviteDto extends contractDto(adminInviteSchema) {}
class AcceptDto extends contractDto(adminInviteAcceptSchema) {}
class TokenDto extends contractDto(oneTimeTokenSchema) {}
class TransferDto extends contractDto(ownerTransferSchema) {}
class GoogleDto extends contractDto(googleSignInSchema) {}
class GoogleRegisterDto extends contractDto(googleRegistrationSchema) {}

const inviteLifetime = 7 * 24 * 60 * 60 * 1000;

/**
 * Admins someone can actually sign in as. Placeholder admins made by the
 * development sign-in (no password, no Google) don't count, so they can't
 * close the first-admin set-up or become the owner.
 */
const usableAdmin = {
  role: 'ADMIN' as const,
  deletedAt: null,
  OR: [{ passwordHash: { not: null } }, { identities: { some: {} } }],
};

/**
 * Administrator access: the first admin (the owner), two-factor
 * authentication, and invitations. Every change is in the audit log.
 */
@Injectable()
export class AdminAccessService {
  constructor(
    private readonly database: PrismaService,
    private readonly sessions: Sessions,
    private readonly mailer: Mailer,
    private readonly attempts: StudentAuthAttempts,
    // accounts.module imports this file too; forwardRef breaks the cycle.
    @Inject(forwardRef(() => AccountsService))
    private readonly accounts: AccountsService,
    private readonly google: GoogleSignIn,
  ) {}

  /** Open only while there is no administrator at all. */
  async setupOpen() {
    const admins = await this.database.user.count({ where: usableAdmin });
    return { open: admins === 0 };
  }

  /**
   * The first account made here becomes the first administrator and owner.
   * A lock makes two people racing for it get one winner.
   */
  async setup(input: SetupDto, ip: string): Promise<SignInResult> {
    await this.attempts.limit('admin-setup', ip, 5, 900);
    const passwordHash = await hashStudentPassword(input.password);
    const user = await this.database.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('admin-setup'))`;
      const admins = await tx.user.count({ where: usableAdmin });
      if (admins > 0)
        throw new ForbiddenException(
          'An administrator already exists. Sign in, or ask the owner for an invitation.',
        );
      const taken = await tx.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (taken)
        throw new ConflictException(
          'This email already has an account. Use a different email for the administrator.',
        );
      // A placeholder admin may hold the owner mark; the new owner takes it.
      await tx.user.updateMany({ where: { isOwner: true }, data: { isOwner: false } });
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          role: 'ADMIN',
          isOwner: true,
          profile: { create: { nickname: input.name } },
        },
        select: { id: true, role: true, twoFactorEnabledAt: true },
      });
      await tx.auditLog.create({
        data: { actorId: created.id, action: 'admin.setup', target: created.id },
      });
      return created;
    });
    return this.accounts.finishSignIn(user, 'web');
  }

  async startTwoFactor(userId: string): Promise<TwoFactorSetup> {
    const user = await this.admin(userId);
    if (user.twoFactorEnabledAt)
      throw new ConflictException('Two-factor authentication is already on');
    const secret = newTotpSecret();
    await this.database.user.update({
      where: { id: userId },
      data: { twoFactorSecret: sealSecret(secret), twoFactorLastStep: null },
    });
    return { secret, uri: otpauthUri(secret, user.email ?? 'admin') };
  }

  /**
   * Turns two-factor on once a code proves the app has the secret. Every
   * other sign-in ends; this one continues as a two-factor session.
   */
  async enableTwoFactor(userId: string, code: string): Promise<TwoFactorEnabled> {
    await this.attempts.limit('two-factor-enable', userId, 10, 300);
    const user = await this.admin(userId);
    if (user.twoFactorEnabledAt)
      throw new ConflictException('Two-factor authentication is already on');
    if (!user.twoFactorSecret)
      throw new BadRequestException('Start the set-up again');
    const step = matchTotp(openSecret(user.twoFactorSecret), code, null);
    if (step === null)
      throw new BadRequestException(
        'That code isn’t right. Check the time on your phone and try the newest code.',
      );
    const backupCodes = newBackupCodes();
    await this.database.$transaction([
      this.database.user.update({
        where: { id: userId },
        data: { twoFactorEnabledAt: new Date(), twoFactorLastStep: step },
      }),
      this.database.twoFactorBackupCode.deleteMany({ where: { userId } }),
      this.database.twoFactorBackupCode.createMany({
        data: backupCodes.map((backup) => ({
          userId,
          codeHash: hashSecret(backup),
        })),
      }),
      this.database.auditLog.create({
        data: { actorId: userId, action: 'admin.2fa.enable', target: userId },
      }),
    ]);
    await this.sessions.endAll(userId);
    const session = await this.sessions.start(
      { id: userId, role: 'ADMIN' },
      'web',
      undefined,
      true,
    );
    return { backupCodes, session };
  }

  /** New backup codes replace the old ones; needs a current code. */
  async newBackupCodes(userId: string, code: string) {
    if (!(await this.accounts.checkSecondFactor(userId, code)))
      throw new BadRequestException('That code isn’t right. Try again.');
    const backupCodes = newBackupCodes();
    await this.database.$transaction([
      this.database.twoFactorBackupCode.deleteMany({ where: { userId } }),
      this.database.twoFactorBackupCode.createMany({
        data: backupCodes.map((backup) => ({
          userId,
          codeHash: hashSecret(backup),
        })),
      }),
      this.database.auditLog.create({
        data: { actorId: userId, action: 'admin.2fa.backup-codes', target: userId },
      }),
    ]);
    return { backupCodes };
  }

  async team(): Promise<AdminTeam> {
    const [admins, invites] = await Promise.all([
      this.database.user.findMany({
        where: { role: 'ADMIN', deletedAt: null },
        orderBy: [{ isOwner: 'desc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          email: true,
          isOwner: true,
          twoFactorEnabledAt: true,
          createdAt: true,
          profile: { select: { nickname: true } },
        },
      }),
      this.database.adminInvite.findMany({
        where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
        include: { invitedBy: { select: { profile: { select: { nickname: true } } } } },
      }),
    ]);
    return {
      admins: admins.map((admin) => ({
        id: admin.id,
        name: admin.profile?.nickname ?? 'Administrator',
        email: admin.email,
        isOwner: admin.isOwner,
        twoFactorEnabled: Boolean(admin.twoFactorEnabledAt),
        createdAt: admin.createdAt.toISOString(),
      })),
      invites: invites.map(inviteSummary),
    };
  }

  async invite(ownerId: string, email: string): Promise<AdminInviteCreated> {
    const owner = await this.owner(ownerId);
    const existing = await this.database.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing)
      throw new ConflictException(
        'This email already has an Exam Noble account. Invite a different email.',
      );
    const token = newSecret();
    const invite = await this.database.$transaction(async (tx) => {
      // A new invitation replaces any earlier one for the same email.
      await tx.adminInvite.updateMany({
        where: { email, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const created = await tx.adminInvite.create({
        data: {
          email,
          tokenHash: hashSecret(token),
          invitedById: ownerId,
          expiresAt: new Date(Date.now() + inviteLifetime),
        },
        include: { invitedBy: { select: { profile: { select: { nickname: true } } } } },
      });
      await tx.auditLog.create({
        data: {
          actorId: ownerId,
          action: 'admin.invite',
          target: created.id,
          metadata: { email },
        },
      });
      return created;
    });
    const link = `${websiteUrl()}/admin/invite?token=${encodeURIComponent(token)}`;
    const emailed = await this.mailer.send(
      adminInviteEmail(email, owner.profile?.nickname ?? 'The owner', link),
    );
    return { invite: inviteSummary(invite), link, emailed };
  }

  async revokeInvite(ownerId: string, inviteId: string) {
    await this.owner(ownerId);
    const revoked = await this.database.adminInvite.updateMany({
      where: { id: inviteId, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count === 0)
      throw new NotFoundException('That invitation was already used or cancelled');
    await this.database.auditLog.create({
      data: { actorId: ownerId, action: 'admin.invite.revoke', target: inviteId },
    });
    return { revoked: true };
  }

  async inviteDetails(token: string): Promise<AdminInviteDetails> {
    const invite = await this.validInvite(token);
    return {
      email: invite.email,
      invitedBy: invite.invitedBy.profile?.nickname ?? 'The owner',
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  /** Creates the new admin's account with a password or with Google. */
  async acceptInvite(input: AcceptDto, ip: string): Promise<SignInResult> {
    await this.attempts.limit('admin-invite', ip, 10, 900);
    const invite = await this.validInvite(input.token);
    let google: { subject: string; email: string } | undefined;
    if (input.ticket) {
      google = await this.google.readTicket(input.ticket);
      if (google.email !== invite.email.toLowerCase())
        throw new BadRequestException(
          `This invitation is for ${invite.email}. Continue with that Google account.`,
        );
    } else if (!input.password) {
      throw new BadRequestException('Choose a password');
    }
    const passwordHash = input.password
      ? await hashStudentPassword(input.password)
      : null;
    const user = await this.database
      .$transaction(async (tx) => {
        const claimed = await tx.adminInvite.updateMany({
          where: {
            id: invite.id,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { acceptedAt: new Date() },
        });
        if (claimed.count === 0) throw expiredInvite();
        const created = await tx.user.create({
          data: {
            email: invite.email,
            passwordHash,
            role: 'ADMIN',
            // The emailed link (or Google) proves the address.
            emailVerifiedAt: new Date(),
            profile: { create: { nickname: input.name } },
            ...(google && {
              identities: {
                create: {
                  provider: 'google',
                  subject: google.subject,
                  email: google.email,
                },
              },
            }),
          },
          select: { id: true, role: true, twoFactorEnabledAt: true },
        });
        await tx.adminInvite.update({
          where: { id: invite.id },
          data: { acceptedBy: created.id },
        });
        await tx.auditLog.create({
          data: {
            actorId: created.id,
            action: 'admin.invite.accept',
            target: invite.id,
            metadata: { invitedBy: invite.invitedById },
          },
        });
        return created;
      })
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        )
          throw new ConflictException(
            'This email or Google account already has an Exam Noble account.',
          );
        throw error;
      });
    return this.accounts.finishSignIn(user, 'web');
  }

  /** Takes away an admin's access and closes their account. */
  async removeAdmin(ownerId: string, adminId: string) {
    await this.owner(ownerId);
    const admin = await this.otherAdmin(ownerId, adminId);
    await this.database.$transaction([
      this.database.user.update({
        where: { id: admin.id },
        data: {
          email: null,
          passwordHash: null,
          emailVerifiedAt: null,
          twoFactorSecret: null,
          twoFactorEnabledAt: null,
          deletedAt: new Date(),
        },
      }),
      this.database.userProfile.updateMany({
        where: { userId: admin.id },
        data: { nickname: 'Removed admin' },
      }),
      this.database.signInIdentity.deleteMany({ where: { userId: admin.id } }),
      this.database.twoFactorBackupCode.deleteMany({ where: { userId: admin.id } }),
      this.database.authToken.deleteMany({ where: { userId: admin.id } }),
      this.database.auditLog.create({
        data: {
          actorId: ownerId,
          action: 'admin.remove',
          target: admin.id,
          metadata: { email: admin.email },
        },
      }),
    ]);
    await this.sessions.endAll(admin.id);
    return { removed: true };
  }

  /** For an admin who lost their phone: they set two-factor up again. */
  async resetTwoFactor(ownerId: string, adminId: string) {
    await this.owner(ownerId);
    const admin = await this.otherAdmin(ownerId, adminId);
    await this.database.$transaction([
      this.database.user.update({
        where: { id: admin.id },
        data: {
          twoFactorSecret: null,
          twoFactorEnabledAt: null,
          twoFactorLastStep: null,
        },
      }),
      this.database.twoFactorBackupCode.deleteMany({ where: { userId: admin.id } }),
      this.database.auditLog.create({
        data: { actorId: ownerId, action: 'admin.2fa.reset', target: admin.id },
      }),
    ]);
    await this.sessions.endAll(admin.id);
    return { reset: true };
  }

  /** Hands ownership to another admin; needs the owner's current code. */
  async transferOwnership(ownerId: string, input: TransferDto) {
    await this.owner(ownerId);
    const admin = await this.otherAdmin(ownerId, input.adminId);
    if (!admin.twoFactorEnabledAt)
      throw new BadRequestException(
        'That admin must set up two-factor authentication first',
      );
    if (!(await this.accounts.checkSecondFactor(ownerId, input.code)))
      throw new BadRequestException('That code isn’t right. Try again.');
    await this.database.$transaction([
      // One owner at a time (a database rule): step down first.
      this.database.user.update({ where: { id: ownerId }, data: { isOwner: false } }),
      this.database.user.update({ where: { id: admin.id }, data: { isOwner: true } }),
      this.database.auditLog.create({
        data: { actorId: ownerId, action: 'admin.owner.transfer', target: admin.id },
      }),
    ]);
    return { transferred: true };
  }

  private async admin(userId: string) {
    const user = await this.database.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        email: true,
        deletedAt: true,
        twoFactorSecret: true,
        twoFactorEnabledAt: true,
      },
    });
    if (!user || user.deletedAt || user.role !== 'ADMIN')
      throw new ForbiddenException('Administrator role required');
    return user;
  }

  private async owner(userId: string) {
    const user = await this.database.user.findUnique({
      where: { id: userId },
      select: {
        isOwner: true,
        role: true,
        deletedAt: true,
        profile: { select: { nickname: true } },
      },
    });
    if (!user || user.deletedAt || user.role !== 'ADMIN' || !user.isOwner)
      throw new ForbiddenException('Only the owner can manage administrators');
    return user;
  }

  private async otherAdmin(ownerId: string, adminId: string) {
    if (adminId === ownerId)
      throw new BadRequestException('Choose another administrator');
    const admin = await this.database.user.findUnique({
      where: { id: adminId },
      select: { id: true, email: true, role: true, deletedAt: true, twoFactorEnabledAt: true },
    });
    if (!admin || admin.deletedAt || admin.role !== 'ADMIN')
      throw new NotFoundException('Administrator not found');
    return admin;
  }

  private async validInvite(token: string) {
    const invite = await this.database.adminInvite.findUnique({
      where: { tokenHash: hashSecret(token) },
      include: { invitedBy: { select: { profile: { select: { nickname: true } } } } },
    });
    if (
      !invite ||
      invite.acceptedAt ||
      invite.revokedAt ||
      invite.expiresAt <= new Date()
    )
      throw expiredInvite();
    return invite;
  }
}

function expiredInvite() {
  return new NotFoundException(
    'This invitation has expired, was cancelled or was already used. Ask the owner for a new one.',
  );
}

function inviteSummary(invite: {
  id: string;
  email: string;
  expiresAt: Date;
  createdAt: Date;
  invitedBy: { profile: { nickname: string } | null };
}): AdminInviteSummary {
  return {
    id: invite.id,
    email: invite.email,
    invitedBy: invite.invitedBy.profile?.nickname ?? 'The owner',
    expiresAt: invite.expiresAt.toISOString(),
    createdAt: invite.createdAt.toISOString(),
  };
}

@ApiTags('Accounts')
@Controller('auth')
export class SignInMethodsController {
  constructor(
    private readonly access: AdminAccessService,
    private readonly google: GoogleSignIn,
    @Inject(forwardRef(() => AccountsService))
    private readonly accounts: AccountsService,
  ) {}

  @Get('providers')
  providers() {
    return this.google.providers();
  }

  @Post('google')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(googleSignInSchema)
  googleSignIn(@Body() input: GoogleDto, @Ip() ip: string) {
    return this.google.signIn(input, ip, (user, client) =>
      this.accounts.finishSignIn(user, client),
    );
  }

  @Post('google/register')
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(googleRegistrationSchema)
  googleRegister(@Body() input: GoogleRegisterDto) {
    return this.google.register(input);
  }

  @Get('admin-setup')
  @Header('Cache-Control', 'no-store')
  setupOpen() {
    return this.access.setupOpen();
  }

  @Post('admin-setup')
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(adminSetupSchema)
  setup(@Body() input: SetupDto, @Ip() ip: string) {
    return this.access.setup(input, ip);
  }

  @Post('admin-invites/lookup')
  @HttpCode(200)
  @ApiContractBody(oneTimeTokenSchema)
  inviteDetails(@Body() input: TokenDto) {
    return this.access.inviteDetails(input.token);
  }

  @Post('admin-invites/accept')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(adminInviteAcceptSchema)
  acceptInvite(@Body() input: AcceptDto, @Ip() ip: string) {
    return this.access.acceptInvite(input, ip);
  }

  @Post('2fa/setup')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  startTwoFactor(@Req() request: AuthenticatedRequest) {
    return this.access.startTwoFactor(request.user.id);
  }

  @Post('2fa/enable')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  @ApiContractBody(twoFactorCodeSchema)
  enableTwoFactor(@Req() request: AuthenticatedRequest, @Body() input: CodeDto) {
    return this.access.enableTwoFactor(request.user.id, input.code);
  }

  @Post('2fa/backup-codes')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @UseGuards(AdminGuard)
  @ApiContractBody(twoFactorCodeSchema)
  backupCodes(@Req() request: AuthenticatedRequest, @Body() input: CodeDto) {
    return this.access.newBackupCodes(request.user.id, input.code);
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin/team')
export class AdminTeamController {
  constructor(private readonly access: AdminAccessService) {}

  @Get()
  team() {
    return this.access.team();
  }

  @Post('invites')
  @ApiContractBody(adminInviteSchema)
  invite(@Req() request: AuthenticatedRequest, @Body() input: InviteDto) {
    return this.access.invite(request.user.id, input.email);
  }

  @Post('invites/:id/revoke')
  @HttpCode(200)
  revokeInvite(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.access.revokeInvite(request.user.id, id);
  }

  @Post('transfer')
  @HttpCode(200)
  @ApiContractBody(ownerTransferSchema)
  transfer(@Req() request: AuthenticatedRequest, @Body() input: TransferDto) {
    return this.access.transferOwnership(request.user.id, input);
  }

  @Post(':id/remove')
  @HttpCode(200)
  remove(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.access.removeAdmin(request.user.id, id);
  }

  @Post(':id/reset-2fa')
  @HttpCode(200)
  resetTwoFactor(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.access.resetTwoFactor(request.user.id, id);
  }
}
