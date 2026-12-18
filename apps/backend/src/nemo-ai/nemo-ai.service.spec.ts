import { NemoAiService } from './nemo-ai.service';
import type { DashboardSummaryDto } from '@nemo/shared';

describe('NemoAiService deterministic grounding', () => {
  const sampleSummary: DashboardSummaryDto = {
    month: 12,
    year: 2026,
    currency: 'USD',
    dataBasis: {
      hasRecordedTransactions: true,
      hasOnboardingEstimates: true,
      recordedTransactionCount: 5,
    },
    totals: {
      recordedIncome: 6450,
      recordedExpenses: 3200,
      estimatedMonthlyIncome: 6200,
      estimatedMonthlyExpenses: 3850,
      effectiveMonthlyIncome: 6450,
      effectiveMonthlyExpenses: 3200,
      remainingCashFlow: 3250,
      totalSavingsProgress: 14500,
      declaredCurrentSavings: 14500,
      declaredExistingDebt: 4200,
      budgetLimitTotal: 3000,
      budgetSpentTotal: 2700,
      budgetUtilizationPct: 90,
    },
    monthlySeries: [],
    expenseBreakdown: [
      { category: 'RENT', amount: 1850, percentage: 57.8, color: '#0F1D3A' },
      { category: 'SUBSCRIPTIONS', amount: 74.97, percentage: 2.3, color: '#F97066' },
    ],
    budgets: [
      {
        id: 'b1',
        category: 'SHOPPING',
        monthlyLimit: 250,
        spent: 312,
        remaining: -62,
        utilizationPct: 124.8,
        alertThresholdPct: 80,
        status: 'EXCEEDED',
        month: 12,
        year: 2026,
      },
    ],
    savingsGoals: [
      {
        id: 's1',
        name: 'Emergency Fund',
        targetAmount: 18000,
        currentAmount: 14500,
        completionPct: 80.6,
        targetDate: null,
        category: 'EMERGENCY_FUND',
        isCompleted: false,
      },
    ],
    recentTransactions: [
      {
        id: 't1',
        type: 'EXPENSE',
        category: 'SUBSCRIPTIONS',
        description: 'Spotify Family',
        amount: 16.99,
        date: '2026-12-06T00:00:00Z',
        source: 'STATEMENT_PDF',
        isRecurring: true,
      },
    ],
    insights: [],
  };

  it('answers spending, biggest expense, budget, and subscription questions from verified data', () => {
    const service = new NemoAiService({} as any, {} as any, {} as any);

    const spent = service.buildDeterministicReply('How much money have I spent this month?', sampleSummary, []);
    expect(spent.content).toContain('$3,200.00');

    const top = service.buildDeterministicReply('What is my biggest expense?', sampleSummary, []);
    expect(top.content).toContain('Rent & Housing');
    expect(top.content).toContain('$1,850.00');

    const budget = service.buildDeterministicReply('Am I exceeding my monthly budget?', sampleSummary, []);
    expect(budget.nemoState).toBe('warning');
    expect(budget.content).toContain('Shopping');

    const subs = service.buildDeterministicReply('How much do I spend on subscriptions?', sampleSummary, []);
    expect(subs.content).toContain('$74.97');
    expect(subs.content).toContain('Spotify Family');
  });
});
