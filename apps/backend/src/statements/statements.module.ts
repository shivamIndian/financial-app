import { Module } from '@nestjs/common';
import { NemoAiModule } from '../nemo-ai/nemo-ai.module';
import { StatementParserService } from './statement-parser.service';
import { StatementsController } from './statements.controller';
import { StatementsService } from './statements.service';

@Module({
  imports: [NemoAiModule],
  controllers: [StatementsController],
  providers: [StatementsService, StatementParserService],
  exports: [StatementsService],
})
export class StatementsModule {}
