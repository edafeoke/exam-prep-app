import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@Injectable()
class ChallengesService {
  capabilities() {
    return { feature: 'challenges', operations: [] as string[] };
  }
}

@ApiTags('Challenges')
@Controller('challenges')
class ChallengesController {
  constructor(private readonly service: ChallengesService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }
}

@Module({ providers: [ChallengesService], controllers: [ChallengesController] })
export class ChallengesModule {}
