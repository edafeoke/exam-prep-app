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
import type { AdminOverview } from '@exam-prep/shared-types';
import { PrismaService } from '../database/prisma.service';
import {
  BillingAdminController,
  BillingAdminService,
} from './billing/billing-admin';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';
import { SubscriptionsModule } from './subscriptions.module';

@Injectable()
class AdminService {
  constructor(private readonly database: PrismaService) {}

  async overview(): Promise<AdminOverview> {
    const [exams, questions, students] = await this.database.$transaction([
      this.database.examCategory.count(),
      this.database.question.count({ where: { publishedAt: { not: null } } }),
      this.database.user.count({ where: { role: 'STUDENT' } }),
    ]);
    return { exams, questions, students };
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('admin')
class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('overview')
  overview(@Req() request: AuthenticatedRequest) {
    if (request.user.role !== 'ADMIN')
      throw new ForbiddenException('Administrator role required');
    return this.admin.overview();
  }
}

@Module({
  imports: [SubscriptionsModule],
  providers: [AdminService, BillingAdminService],
  controllers: [AdminController, BillingAdminController],
})
export class AdminModule {}
