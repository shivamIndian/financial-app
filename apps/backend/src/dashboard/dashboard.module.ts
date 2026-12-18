import { Module } from '@nestjs/common';
import { BudgetsModule } from '../budgets/budgets.module';
import { SavingsModule } from '../savings/savings.module';
import { TransactionsModule } from '../transactions/transactions.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { InsightsService } from './insights.service';

@Module({
  imports: [BudgetsModule, SavingsModule, TransactionsModule],
  controllers: [DashboardController],
  providers: [DashboardService, InsightsService],
  exports: [DashboardService, InsightsService],
})
export class DashboardModule {}
