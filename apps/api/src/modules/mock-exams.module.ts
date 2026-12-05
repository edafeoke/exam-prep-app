import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@Injectable()
class MockExamsService {
  capabilities() {
    return { feature: 'mock-exams', operations: [] as string[] };
  }
}

@ApiTags('MockExams')
@Controller('mock-exams')
class MockExamsController {
  constructor(private readonly service: MockExamsService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }
}

@Module({ providers: [MockExamsService], controllers: [MockExamsController] })
export class MockExamsModule {}
