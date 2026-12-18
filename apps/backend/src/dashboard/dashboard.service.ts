import { Injectable } from '@nestjs/common';
import {
  CATEGORY_COLORS,
  type DashboardSummaryDto,
  type ExpenseCategory,
} from '@nemo/shared';
import { BudgetsService } from '../budgets/budgets.service';
import { PrismaService } from '../prisma/prisma.service';
import { SavingsService } from '../savings/savings.service';
import { TransactionsService } from '../transactions/transactions.service';
import { InsightsService } from './insights.service';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budgetsService: BudgetsService,
    private readonly savingsService: SavingsService,
    private readonly transactionsService: TransactionsService,
    private readonly insightsService: InsightsService,
  ) {}

  async getSummary(userId: string, month?: number, year?: number): Promise<DashboardSummaryDto> {
    const now = new Date();
    const targetMonth = month ?? now.getMonth() + 1;
    const targetYear = year ?? now.getFullYear();

    const monthStart = new Date(targetYear, targetMonth - 1, 1, 0, 0, 0);
    const monthEnd = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);

    const prevDate = new Date(targetYear, targetMonth - 2, 1);
    const prevStart = new Date(prevDate.getFullYear(), prevDate.getMonth(), 1, 0, 0, 0);
    const prevEnd = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0, 23, 59, 59, 999);

    const seriesStart = new Date(targetYear, targetMonth - 6, 1, 0, 0, 0);

    const [
      profile,
      monthTransactions,
      prevExpensesAgg,
      seriesTransactions,
      budgets,
      savingsGoals,
      recentRows,
      totalRecordedCount,
    ] = await Promise.all([
      this.prisma.financialProfile.findUnique({ where: { userId } }),
      this.prisma.transaction.findMany({
        where: {
          userId,
          date: { gte: monthStart, lte: monthEnd },
        },
        orderBy: { date: 'desc' },
      }),
      this.prisma.transaction.aggregate({
        where: {
          userId,
          type: 'EXPENSE',
          date: { gte: prevStart, lte: prevEnd },
        },
        _sum: { amount: true },
      }),
      this.prisma.transaction.findMany({
        where: {
          userId,
          date: { gte: seriesStart, lte: monthEnd },
        },
        select: { type: true, amount: true, date: true },
      }),
      this.budgetsService.listWithUtilization(userId, targetMonth, targetYear),
      this.savingsService.list(userId),
      this.prisma.transaction.findMany({
        where: { userId },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: 8,
      }),
      this.prisma.transaction.count({ where: { userId } }),
    ]);

    const currency = profile?.currency ?? 'USD';
    const estimatedMonthlyIncome = Number(profile?.estimatedMonthlyIncome ?? 0);
    const estimatedMonthlyExpenses = Number(profile?.estimatedMonthlyExpenses ?? 0);
    const declaredCurrentSavings = Number(profile?.declaredCurrentSavings ?? 0);
    const declaredExistingDebt = Number(profile?.declaredExistingDebt ?? 0);

    let recordedIncome = 0;
    let recordedExpenses = 0;
    let recurringSubscriptionTotal = 0;
    let recurringSubscriptionCount = 0;
    const categoryTotals = new Map<string, number>();

    for (const tx of monthTransactions) {
      const amt = Number(tx.amount);
      if (tx.type === 'INCOME') {
        recordedIncome += amt;
      } else {
        recordedExpenses += amt;
        categoryTotals.set(tx.category, (categoryTotals.get(tx.category) ?? 0) + amt);
        if (tx.category === 'SUBSCRIPTIONS') {
          recurringSubscriptionTotal += amt;
          recurringSubscriptionCount += 1;
        }
      }
    }

    recordedIncome = Math.round(recordedIncome * 100) / 100;
    recordedExpenses = Math.round(recordedExpenses * 100) / 100;
    recurringSubscriptionTotal = Math.round(recurringSubscriptionTotal * 100) / 100;

    const hasRecordedTransactions = monthTransactions.length > 0;
    const hasOnboardingEstimates = estimatedMonthlyIncome > 0 || estimatedMonthlyExpenses > 0;

    const effectiveMonthlyIncome =
      recordedIncome > 0 ? recordedIncome : estimatedMonthlyIncome;
    const effectiveMonthlyExpenses =
      recordedExpenses > 0 ? recordedExpenses : estimatedMonthlyExpenses;
    const remainingCashFlow =
      Math.round((effectiveMonthlyIncome - effectiveMonthlyExpenses) * 100) / 100;

    const totalSavingsProgress = Math.round(
      savingsGoals.reduce((acc, g) => acc + g.currentAmount, 0) * 100,
    ) / 100;

    const budgetLimitTotal = Math.round(
      budgets.reduce((acc, b) => acc + b.monthlyLimit, 0) * 100,
    ) / 100;
    const budgetSpentTotal = Math.round(
      budgets.reduce((acc, b) => acc + b.spent, 0) * 100,
    ) / 100;
    const budgetUtilizationPct =
      budgetLimitTotal > 0
        ? Math.round((budgetSpentTotal / budgetLimitTotal) * 1000) / 10
        : 0;

    const expenseBreakdown = Array.from(categoryTotals.entries())
      .map(([category, amount]) => ({
        category: category as ExpenseCategory,
        amount: Math.round(amount * 100) / 100,
        percentage:
          recordedExpenses > 0
            ? Math.round((amount / recordedExpenses) * 1000) / 10
            : 0,
        color: CATEGORY_COLORS[category] ?? '#64748B',
      }))
      .sort((a, b) => b.amount - a.amount);

    // Build 6-month series
    const monthlySeries: DashboardSummaryDto['monthlySeries'] = [];
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(targetYear, targetMonth - 1 - offset, 1);
      const m = d.getMonth() + 1;
      const y = d.getFullYear();
      let inc = 0;
      let exp = 0;
      for (const item of seriesTransactions) {
        if (item.date.getMonth() + 1 === m && item.date.getFullYear() === y) {
          if (item.type === 'INCOME') inc += Number(item.amount);
          else exp += Number(item.amount);
        }
      }
      monthlySeries.push({
        label: MONTH_LABELS[m - 1],
        month: m,
        year: y,
        income: Math.round(inc * 100) / 100,
        expenses: Math.round(exp * 100) / 100,
      });
    }

    const previousMonthExpenses = Number(prevExpensesAgg._sum.amount ?? 0);

    const insights = this.insightsService.generate({
      currency,
      recordedIncome,
      recordedExpenses,
      effectiveIncome: effectiveMonthlyIncome,
      effectiveExpenses: effectiveMonthlyExpenses,
      previousMonthExpenses,
      expenseBreakdown,
      budgets,
      recurringSubscriptionTotal,
      recurringSubscriptionCount,
      hasRecordedTransactions,
    });

    return {
      month: targetMonth,
      year: targetYear,
      currency,
      dataBasis: {
        hasRecordedTransactions,
        hasOnboardingEstimates,
        recordedTransactionCount: totalRecordedCount,
      },
      totals: {
        recordedIncome,
        recordedExpenses,
        estimatedMonthlyIncome,
        estimatedMonthlyExpenses,
        effectiveMonthlyIncome,
        effectiveMonthlyExpenses,
        remainingCashFlow,
        totalSavingsProgress,
        declaredCurrentSavings,
        declaredExistingDebt,
        budgetLimitTotal,
        budgetSpentTotal,
        budgetUtilizationPct,
      },
      monthlySeries,
      expenseBreakdown,
      budgets,
      savingsGoals,
      recentTransactions: recentRows.map((r) => this.transactionsService.toDto(r)),
      insights,
    };
  }
}
