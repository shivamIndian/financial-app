import {
  Body,
  Controller,
  Get,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import * as multer from 'multer';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ConfirmStatementDto } from './dto/confirm-statement.dto';
import { StatementsService } from './statements.service';

@ApiTags('Statements')
@ApiBearerAuth()
@Controller('statements')
export class StatementsController {
  constructor(private readonly statementsService: StatementsService) {}

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload and parse a PDF bank statement' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile(
      new ParseFilePipe({
        validators: [new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 })],
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.statementsService.uploadAndParse(user.id, file);
  }

  @Get()
  @ApiOperation({ summary: 'List uploaded statements for the authenticated user' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.statementsService.listStatements(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get statement extraction details' })
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.statementsService.getStatement(user.id, id);
  }

  @Post(':id/confirm')
  @ApiOperation({ summary: 'Save user-reviewed statement transactions into PostgreSQL' })
  confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ConfirmStatementDto,
  ) {
    return this.statementsService.confirmTransactions(user.id, id, dto);
  }
}
