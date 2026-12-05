import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@Injectable()
class PracticeService {
  capabilities() {
    return { feature: 'practice', operations: [] as string[] };
  }
}

@ApiTags('Practice')
@Controller('practice')
class PracticeController {
  constructor(private readonly service: PracticeService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }
}

@Module({ providers: [PracticeService], controllers: [PracticeController] })
export class PracticeModule {}
