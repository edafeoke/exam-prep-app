import {
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../database/prisma.service';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';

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
}

@Module({ providers: [UsersService], controllers: [UsersController] })
export class UsersModule {}
