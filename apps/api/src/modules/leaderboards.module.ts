import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@Injectable()
class LeaderboardsService {
  capabilities() {
    return { feature: 'leaderboards', operations: [] as string[] };
  }
}

@ApiTags('Leaderboards')
@Controller('leaderboards')
class LeaderboardsController {
  constructor(private readonly service: LeaderboardsService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }
}

@Module({
  providers: [LeaderboardsService],
  controllers: [LeaderboardsController],
})
export class LeaderboardsModule {}
