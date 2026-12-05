import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  Header,
  Injectable,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  questionDraftSchema,
  questionEditSchema,
  questionRevisionSchema,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../common/http';
import { QuestionBankService } from './question-bank.service';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';

class QuestionDraftDto extends contractDto(questionDraftSchema) {}
class QuestionEditDto extends contractDto(questionEditSchema) {}
class QuestionRevisionDto extends contractDto(questionRevisionSchema) {}

@Injectable()
class QuestionBankAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (
      context.switchToHttp().getRequest<AuthenticatedRequest>().user.role !==
      'ADMIN'
    ) {
      throw new ForbiddenException('Administrator role required');
    }
    return true;
  }
}

@ApiTags('Questions')
@Controller('questions')
class QuestionsController {
  constructor(private readonly bank: QuestionBankService) {}

  @Get('capabilities')
  capabilities() {
    return { feature: 'questions', operations: ['download-pack'] };
  }

  @Get('packs/senior-waec-maths')
  @Header('Cache-Control', 'no-store')
  latest() {
    return this.bank.latest();
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(SessionGuard, QuestionBankAdminGuard)
@Controller('admin/questions')
class QuestionBankController {
  constructor(private readonly bank: QuestionBankService) {}

  @Get()
  list() {
    return this.bank.list();
  }

  @Post()
  @ApiContractBody(questionDraftSchema)
  create(@Body() draft: QuestionDraftDto) {
    return this.bank.save(draft);
  }

  @Put(':id')
  @ApiContractBody(questionEditSchema)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { revision, ...draft }: QuestionEditDto,
  ) {
    return this.bank.save(draft, { id, revision });
  }

  @Post(':id/review')
  @ApiContractBody(questionRevisionSchema)
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: QuestionRevisionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.bank.review(id, body.revision, request.user.id);
  }

  @Post('publish')
  publish(@Req() request: AuthenticatedRequest) {
    return this.bank.publish(request.user.id);
  }
}

@Module({
  providers: [QuestionBankService, QuestionBankAdminGuard],
  controllers: [QuestionsController, QuestionBankController],
})
export class QuestionsModule {}
