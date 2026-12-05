import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@Injectable()
class NotificationsService {
  capabilities() {
    return { feature: 'notifications', operations: [] as string[] };
  }
}

@ApiTags('Notifications')
@Controller('notifications')
class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }
}

@Module({
  providers: [NotificationsService],
  controllers: [NotificationsController],
})
export class NotificationsModule {}
