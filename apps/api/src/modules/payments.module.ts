import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@Injectable()
class PaymentsService {
  capabilities() {
    return { feature: 'payments', operations: [] as string[] };
  }
}

@ApiTags('Payments')
@Controller('payments')
class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }
}

@Module({ providers: [PaymentsService], controllers: [PaymentsController] })
export class PaymentsModule {}
