import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@Injectable()
class WeeklyQuizService {
  capabilities() {
    return { feature: 'weekly-quiz', operations: [] as string[] };
  }
}

@ApiTags('WeeklyQuiz')
@Controller('weekly-quiz')
class WeeklyQuizController {
  constructor(private readonly service: WeeklyQuizService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }
}

@Module({ providers: [WeeklyQuizService], controllers: [WeeklyQuizController] })
export class WeeklyQuizModule {}
