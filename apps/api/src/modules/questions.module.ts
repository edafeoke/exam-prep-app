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
  questionImportSchema,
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
class QuestionImportDto extends contractDto(questionImportSchema) {}

@Injectable()
class QuestionBankAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (user.role !== 'ADMIN')
      throw new ForbiddenException('Administrator role required');
    if (!user.twoFactor)
      throw new ForbiddenException(
        'Two-factor authentication is required for administrators',
      );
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

  @Post('import')
  @ApiContractBody(questionImportSchema)
  import(
    @Body() body: QuestionImportDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.bank.importMany(body.questions, request.user.id);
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
  exports: [QuestionBankService],
  controllers: [QuestionsController, QuestionBankController],
})
export class QuestionsModule {}
