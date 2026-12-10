import {
  Body,
  Controller,
  Delete,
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
import { pushDeviceSchema, pushTokenSchema } from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../common/http';
import { IntegrationsModule } from '../integrations/integrations.module';
import { AnnouncementsService } from './admin/announcements';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';

class DeviceDto extends contractDto(pushDeviceSchema) {}
class TokenDto extends contractDto(pushTokenSchema) {}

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

  /** This phone should get a push when a message arrives. */
  @Post('devices')
  @HttpCode(200)
  @ApiContractBody(pushDeviceSchema)
  register(@Req() request: AuthenticatedRequest, @Body() input: DeviceDto) {
    return this.announcements.registerDevice(
      request.user.id,
      input.token,
      input.platform,
    );
  }

  /** Signing out: this phone stops getting pushes for the account. */
  @Delete('devices')
  @ApiContractBody(pushTokenSchema)
  remove(@Req() request: AuthenticatedRequest, @Body() input: TokenDto) {
    return this.announcements.removeDevice(request.user.id, input.token);
  }
}

@Module({
  imports: [IntegrationsModule],
  providers: [AnnouncementsService],
  controllers: [NotificationsController],
  exports: [AnnouncementsService],
})
export class NotificationsModule {}
