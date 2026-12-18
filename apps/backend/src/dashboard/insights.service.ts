import { Injectable } from '@nestjs/common';
import { CATEGORY_LABELS, type BudgetSummaryDto, type FinancialInsightDto } from '@nemo/shared';

interface InsightInput {
  currency: string;
  recordedIncome: number;
  recordedExpenses: number;
  effectiveIncome: number;
  effectiveExpenses: number;
  previousMonthExpenses: number;
  expenseBreakdown: Array<{ category: string; amount: number; percentage: number }>;
  budgets: BudgetSummaryDto[];
  recurringSubscriptionTotal: number;
  recurringSubscriptionCount: number;
  hasRecordedTransactions: boolean;
}

@Injectable()
export class InsightsService {
  generate(input: InsightInput): FinancialInsightDto[] {
    const insights: FinancialInsightDto[] = [];
    const sym = input.currency === 'USD' ? '$' : `${input.currency} `;

    if (!input.hasRecordedTransactions && input.effectiveIncome === 0 && input.effectiveExpenses === 0) {
      insights.push({
        id: 'empty-data',
        type: 'SAVINGS_OPPORTUNITY',
        severity: 'info',
        title: 'Add your first records',
        message:
          'Upload a bank statement PDF or add income and expenses manually so Nemo can calculate verified insights.',
      });
      return insights;
    }

    // 1. Top spending category
    if (input.expenseBreakdown.length > 0) {
      const top = input.expenseBreakdown[0];
      const label = CATEGORY_LABELS[top.category] ?? top.category;
      insights.push({
        id: 'top-spending',
        type: 'TOP_SPENDING',
        severity: 'info',
        title: `Highest spend: ${label}`,
        message: `${label} accounts for ${top.percentage.toFixed(1)}% (${sym}${top.amount.toFixed(2)}) of your recorded expenses this month.`,
        metricValue: top.amount,
        category: top.category,
      });
    }

    // 2. Budget alerts
    const exceeded = input.budgets.filter((b) => b.status === 'EXCEEDED');
    const nearLimit = input.budgets.filter((b) => b.status === 'NEAR_LIMIT');
    if (exceeded.length > 0) {
      const b = exceeded[0];
      const label = CATEGORY_LABELS[b.category] ?? b.category;
      insights.push({
        id: `budget-exceeded-${b.category}`,
        type: 'BUDGET_ALERT',
        severity: 'warning',
        title: `${label} budget exceeded`,
        message: `You spent ${sym}${b.spent.toFixed(2)} against a ${sym}${b.monthlyLimit.toFixed(2)} budget (${b.utilizationPct}%).`,
        metricValue: b.spent - b.monthlyLimit,
        category: b.category,
      });
    } else if (nearLimit.length > 0) {
      const b = nearLimit[0];
      const label = CATEGORY_LABELS[b.category] ?? b.category;
      insights.push({
        id: `budget-near-${b.category}`,
        type: 'BUDGET_ALERT',
        severity: 'warning',
        title: `${label} nearing limit`,
        message: `You have used ${b.utilizationPct}% of your ${label} budget (${sym}${b.remaining.toFixed(2)} left).`,
        metricValue: b.remaining,
        category: b.category,
      });
    }

    // 3. Subscriptions
    if (input.recurringSubscriptionTotal > 0) {
      insights.push({
        id: 'subscriptions',
        type: 'SUBSCRIPTIONS',
        severity: input.recurringSubscriptionTotal > 100 ? 'warning' : 'info',
        title: 'Recurring subscriptions',
        message: `You spent ${sym}${input.recurringSubscriptionTotal.toFixed(2)} across ${input.recurringSubscriptionCount} subscription charge(s) this month.`,
        metricValue: input.recurringSubscriptionTotal,
        category: 'SUBSCRIPTIONS',
      });
    }

    // 4. Income vs Expense Cash Flow
    const netFlow = input.effectiveIncome - input.effectiveExpenses;
    if (input.effectiveIncome > 0) {
      const savingsRate = Math.round((netFlow / input.effectiveIncome) * 1000) / 10;
      if (netFlow >= 0) {
        insights.push({
          id: 'cash-flow-positive',
          type: 'CASH_FLOW',
          severity: savingsRate >= 20 ? 'positive' : 'info',
          title: `Positive cash flow (${savingsRate}% rate)`,
          message: `After ${sym}${input.effectiveExpenses.toFixed(2)} in expenses, you have ${sym}${netFlow.toFixed(2)} remaining this month.`,
          metricValue: netFlow,
        });
      } else {
        insights.push({
          id: 'cash-flow-negative',
          type: 'CASH_FLOW',
          severity: 'warning',
          title: 'Monthly cash flow deficit',
          message: `Expenses exceed income by ${sym}${Math.abs(netFlow).toFixed(2)} this month. Review discretionary categories to rebalance.`,
          metricValue: netFlow,
        });
      }
    }

    // 5. Month-over-month spending trend
    if (input.previousMonthExpenses > 0 && input.recordedExpenses > 0) {
      const diff = input.recordedExpenses - input.previousMonthExpenses;
      const pctChange = Math.round((diff / input.previousMonthExpenses) * 1000) / 10;
      insights.push({
        id: 'spending-trend',
        type: 'TREND',
        severity: diff > 0 ? 'warning' : 'positive',
        title:
          diff > 0
            ? `Spending up ${pctChange}% vs last month`
            : `Spending down ${Math.abs(pctChange)}% vs last month`,
        message:
          diff > 0
            ? `Recorded spending is ${sym}${diff.toFixed(2)} higher than last month (${sym}${input.previousMonthExpenses.toFixed(2)}).`
            : `Nice work! Recorded spending is ${sym}${Math.abs(diff).toFixed(2)} lower than last month.`,
        metricValue: diff,
      });
    }

    // 6. Savings opportunity
    const discretionary = input.expenseBreakdown.filter((e) =>
      ['DINING', 'SHOPPING', 'ENTERTAINMENT', 'SUBSCRIPTIONS'].includes(e.category),
    );
    const discretionarySum = discretionary.reduce((acc, item) => acc + item.amount, 0);
    if (discretionarySum > 0) {
      const potentialSave = Math.round(discretionarySum * 0.15 * 100) / 100;
      insights.push({
        id: 'savings-opportunity',
        type: 'SAVINGS_OPPORTUNITY',
        severity: 'positive',
        title: 'Savings opportunity',
        message: `Trimming 15% from discretionary categories (Dining, Shopping, Entertainment, Subscriptions) could free ${sym}${potentialSave.toFixed(2)}/month.`,
        metricValue: potentialSave,
      });
    }

    return insights;
  }
}
