import { Module } from '@nestjs/common';
import { StatementParserService } from './statement-parser.service';
import { StatementsController } from './statements.controller';
import { StatementsService } from './statements.service';

@Module({
  controllers: [StatementsController],
  providers: [StatementsService, StatementParserService],
  exports: [StatementsService],
})
export class StatementsModule {}
