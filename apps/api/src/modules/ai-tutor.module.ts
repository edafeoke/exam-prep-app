import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@Injectable()
class AiTutorService {
  capabilities() {
    return { feature: 'ai-tutor', operations: [] as string[] };
  }
}

@ApiTags('AiTutor')
@Controller('ai-tutor')
class AiTutorController {
  constructor(private readonly service: AiTutorService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }
}

@Module({ providers: [AiTutorService], controllers: [AiTutorController] })
export class AiTutorModule {}
