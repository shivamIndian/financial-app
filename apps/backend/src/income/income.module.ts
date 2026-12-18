import { Module } from '@nestjs/common';
import { TransactionsModule } from '../transactions/transactions.module';
import { IncomeController } from './income.controller';
import { IncomeService } from './income.service';

@Module({
  imports: [TransactionsModule],
  controllers: [IncomeController],
  providers: [IncomeService],
})
export class IncomeModule {}
