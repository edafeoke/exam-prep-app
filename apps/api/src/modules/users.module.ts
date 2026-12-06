import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Injectable,
  Module,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  examNames,
  examSlugs,
  type AccountExam,
  type ExamSlug,
} from '@exam-prep/shared-types';
import { z } from 'zod';
import { ApiContractBody, contractDto } from '../common/http';
import { PrismaService } from '../database/prisma.service';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';

const examSchema = z.object({ exam: z.enum(examSlugs) });
class ExamDto extends contractDto(examSchema) {}

const knownExam = (value: string | null): ExamSlug | null =>
  (examSlugs as readonly string[]).includes(value ?? '')
    ? (value as ExamSlug)
    : null;

@Injectable()
export class UsersService {
  constructor(private readonly database: PrismaService) {}

  async findSessionUser(id: string) {
    const user = await this.database.user.findUnique({
      where: { id },
      select: { id: true, role: true, profile: { select: { nickname: true } } },
    });
    if (!user) throw new ForbiddenException('User account unavailable');
    return user;
  }

  async exam(id: string): Promise<AccountExam> {
    const user = await this.database.user.findUnique({
      where: { id },
      select: { examSlug: true },
    });
    if (!user) throw new ForbiddenException('User account unavailable');
    return { exam: knownExam(user.examSlug) };
  }

  /**
   * Sets the account's exam the first time. Choosing the same exam again is
   * fine; a different one is refused, because the exam can't be changed.
   */
  async lockExam(id: string, exam: ExamSlug): Promise<AccountExam> {
    // Only fills an empty value, so two devices can't both set one.
    await this.database.user.updateMany({
      where: { id, examSlug: null },
      data: { examSlug: exam },
    });
    const current = await this.exam(id);
    if (current.exam !== exam)
      throw new ConflictException(
        `This account is set to ${current.exam ? examNames[current.exam] : 'another exam'}`,
      );
    return current;
  }
}

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('users')
class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return this.users.findSessionUser(request.user.id);
  }

  /** The exam fixed on the account, or null before it is chosen. */
  @Get('me/exam')
  exam(@Req() request: AuthenticatedRequest) {
    return this.users.exam(request.user.id);
  }

  @Post('me/exam')
  @HttpCode(200)
  @ApiContractBody(examSchema)
  lockExam(@Req() request: AuthenticatedRequest, @Body() input: ExamDto) {
    return this.users.lockExam(request.user.id, input.exam);
  }
}

@Module({ providers: [UsersService], controllers: [UsersController] })
export class UsersModule {}
