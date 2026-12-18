import {
  BadRequestException,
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
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import * as multer from 'multer';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ConfirmStatementDto } from './dto/confirm-statement.dto';
import { StatementsService } from './statements.service';

export class UploadStatementBase64Dto {
  @ApiProperty({ example: 'statement.pdf' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  filename!: string;

  @ApiProperty({ description: 'Base64-encoded PDF file contents' })
  @IsString()
  @MinLength(10)
  contentBase64!: string;
}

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

  @Post('upload-base64')
  @ApiOperation({ summary: 'Upload and parse a base64-encoded PDF bank statement (mobile fallback)' })
  uploadBase64(@CurrentUser() user: AuthenticatedUser, @Body() dto: UploadStatementBase64Dto) {
    const cleanB64 = dto.contentBase64.replace(/^data:[^;]+;base64,/, '').trim();
    const buffer = Buffer.from(cleanB64, 'base64');
    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
      throw new BadRequestException('PDF file must be non-empty and under 10 MB.');
    }
    return this.statementsService.uploadAndParse(user.id, {
      originalname: dto.filename,
      mimetype: 'application/pdf',
      buffer,
      size: buffer.length,
    } as Express.Multer.File);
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
