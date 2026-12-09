import {
  Controller,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AnnouncementsService } from './admin/announcements';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';

/** A signed-in student's messages from the Exam Noble team. */
@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('notifications')
class NotificationsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  inbox(@Req() request: AuthenticatedRequest) {
    return this.announcements.inbox(request.user.id);
  }

  @Post(':id/read')
  @HttpCode(200)
  read(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.announcements.markRead(request.user.id, id);
  }
}

@Module({
  providers: [AnnouncementsService],
  controllers: [NotificationsController],
  exports: [AnnouncementsService],
})
export class NotificationsModule {}
