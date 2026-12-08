import { createHash, timingSafeEqual } from 'node:crypto';
import {
  Body,
  Controller,
  Global,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ApiTags } from '@nestjs/swagger';
import type { DevSession } from '@exam-prep/shared-types';
import { devSignInSchema, type DevSignInInput } from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../common/http';
import { readEnvironment } from '../config/environment';
import { PrismaService } from '../database/prisma.service';
import { SessionGuard } from './session.guard';
import { StudentAuthController, StudentAuthService } from './student-auth';
import { StudentAuthAttempts } from './student-auth-rate-limit';

class DevSignInDto extends contractDto(devSignInSchema) {}

const localAccounts = {
  STUDENT: { email: 'student@exam-prep.invalid', nickname: 'Local student' },
  ADMIN: { email: 'admin@exam-prep.invalid', nickname: 'Local administrator' },
} as const;

@Injectable()
class AuthService {
  constructor(
    private readonly database: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async signInDevelopment(input: DevSignInInput): Promise<DevSession> {
    const env = readEnvironment();
    if (
      !env.DEV_AUTH_ENABLED ||
      env.APP_ENV !== 'development' ||
      !env.DEV_AUTH_TOKEN
    ) {
      throw new NotFoundException();
    }
    const digest = (value: string) =>
      createHash('sha256').update(value).digest();
    if (!timingSafeEqual(digest(input.token), digest(env.DEV_AUTH_TOKEN))) {
      throw new UnauthorizedException('Invalid development token');
    }

    const { email, nickname } = localAccounts[input.role];
    const user = await this.database.user.upsert({
      where: { email },
      update: {},
      create: { email, role: input.role, profile: { create: { nickname } } },
      select: { id: true, role: true },
    });
    if (user.role !== input.role)
      throw new UnauthorizedException('Development role unavailable');
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
      // Development sign-in only exists locally and on demos; it stands in
      // for the whole sign-in, two-factor step included.
      ...(user.role === 'ADMIN' && { tfa: true }),
    });
    return { accessToken, user };
  }
}

@ApiTags('Authentication')
@Controller('auth')
class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('dev-session')
  @HttpCode(200)
  @ApiContractBody(devSignInSchema)
  signIn(@Body() input: DevSignInDto) {
    return this.auth.signInDevelopment(input);
  }
}

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: readEnvironment().JWT_SECRET,
        signOptions: {
          expiresIn: '4h',
          issuer: 'exam-prep',
          audience: 'exam-prep-clients',
          algorithm: 'HS256',
        },
        verifyOptions: {
          issuer: 'exam-prep',
          audience: 'exam-prep-clients',
          algorithms: ['HS256'],
        },
      }),
    }),
  ],
  providers: [
    AuthService,
    SessionGuard,
    StudentAuthService,
    StudentAuthAttempts,
  ],
  controllers: [AuthController, StudentAuthController],
  exports: [JwtModule, SessionGuard, StudentAuthAttempts],
})
export class AuthModule {}
