import { createHmac, randomInt, randomUUID } from 'node:crypto';
import {
  Body,
  ConflictException,
  Controller,
  Header,
  HttpCode,
  Injectable,
  Ip,
  NotFoundException,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiTags } from '@nestjs/swagger';
import type {
  DevelopmentPhoneChallenge,
  DevSession,
  SessionUser,
} from '@exam-prep/shared-types';
import {
  emailRegistrationSchema,
  emailSignInSchema,
  phoneRequestSchema,
  phoneVerificationSchema,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../common/http';
import { readEnvironment } from '../config/environment';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { StudentAuthAttempts } from './student-auth-rate-limit';
import { hashStudentPassword, verifyStudentPassword } from './student-password';

class EmailRegistrationDto extends contractDto(emailRegistrationSchema) {}
class EmailSignInDto extends contractDto(emailSignInSchema) {}
class PhoneRequestDto extends contractDto(phoneRequestSchema) {}
class PhoneVerificationDto extends contractDto(phoneVerificationSchema) {}

function developmentEnvironment() {
  const env = readEnvironment();
  if (env.APP_ENV !== 'development' || !env.DEV_AUTH_ENABLED)
    throw new NotFoundException('This sign-in method is unavailable');
  return env;
}

@Injectable()
export class StudentAuthService {
  constructor(
    private readonly db: PrismaService,
    private readonly jwt: JwtService,
    private readonly attempts: StudentAuthAttempts,
  ) {}

  async createEmailAccount(
    { email, password }: EmailRegistrationDto,
    ip: string,
  ) {
    developmentEnvironment();
    await this.attempts.limit('register', ip, 8, 900);
    const passwordHash = await hashStudentPassword(password);
    try {
      const user = await this.db.user.create({
        data: {
          email,
          passwordHash,
          role: 'STUDENT',
          profile: { create: { nickname: 'Student' } },
        },
        select: { id: true, role: true },
      });
      return this.session(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Could not create an account with this email. Try signing in.',
        );
      }
      throw error;
    }
  }

  async signInEmail({ email, password }: EmailSignInDto, ip: string) {
    developmentEnvironment();
    await this.attempts.limit('email-ip', ip, 20, 300);
    await this.attempts.limit('email-account', email, 8, 300);
    const user = await this.db.user.findUnique({
      where: { email },
      select: { id: true, role: true, passwordHash: true },
    });
    const valid = await verifyStudentPassword(
      password,
      user?.role === 'STUDENT' ? user.passwordHash : null,
    );
    if (!valid || user?.role !== 'STUDENT')
      throw new UnauthorizedException('Email or password is incorrect');
    return this.session({ id: user.id, role: user.role });
  }

  async requestPhoneCode(
    { phone }: PhoneRequestDto,
    ip: string,
  ): Promise<DevelopmentPhoneChallenge> {
    const { JWT_SECRET } = developmentEnvironment();
    await this.attempts.limit('phone-ip', ip, 12, 300);
    await this.attempts.limit('phone-number', phone, 4, 300);
    const challengeId = randomUUID();
    const testCode = String(randomInt(100000, 1_000_000));
    await this.attempts.storeCode(
      challengeId,
      phone,
      this.codeDigest(challengeId, testCode, JWT_SECRET),
    );
    return { challengeId, phone, testCode };
  }

  async signInPhone({ challengeId, code }: PhoneVerificationDto, ip: string) {
    const { JWT_SECRET } = developmentEnvironment();
    await this.attempts.limit('phone-verify', ip, 30, 300);
    const phone = await this.attempts.verifyCode(
      challengeId,
      this.codeDigest(challengeId, code, JWT_SECRET),
    );
    if (!phone)
      throw new UnauthorizedException('That code is incorrect or has expired');
    const user = await this.db.user.upsert({
      where: { phone },
      update: {},
      create: {
        phone,
        role: 'STUDENT',
        profile: { create: { nickname: 'Student' } },
      },
      select: { id: true, role: true },
    });
    if (user.role !== 'STUDENT')
      throw new UnauthorizedException('Student account unavailable');
    return this.session(user);
  }

  private codeDigest(id: string, code: string, secret: string) {
    return createHmac('sha256', secret)
      .update(`phone-code:${id}:${code}`)
      .digest('hex');
  }

  private async session(user: SessionUser): Promise<DevSession> {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
    });
    return { accessToken, user };
  }
}

@ApiTags('Authentication')
@Controller('auth/student')
export class StudentAuthController {
  constructor(private readonly auth: StudentAuthService) {}

  @Post('email/register')
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(emailRegistrationSchema)
  register(@Body() input: EmailRegistrationDto, @Ip() ip: string) {
    return this.auth.createEmailAccount(input, ip);
  }

  @Post('email/sign-in')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(emailSignInSchema)
  email(@Body() input: EmailSignInDto, @Ip() ip: string) {
    return this.auth.signInEmail(input, ip);
  }

  @Post('phone/request')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(phoneRequestSchema)
  phone(@Body() input: PhoneRequestDto, @Ip() ip: string) {
    return this.auth.requestPhoneCode(input, ip);
  }

  @Post('phone/verify')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiContractBody(phoneVerificationSchema)
  verify(@Body() input: PhoneVerificationDto, @Ip() ip: string) {
    return this.auth.signInPhone(input, ip);
  }
}
