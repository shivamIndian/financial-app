import { DashboardService } from './dashboard.service';
import { InsightsService } from './insights.service';
import { TransactionsService } from '../transactions/transactions.service';

describe('DashboardService deterministic calculations', () => {
  it('computes recorded totals, cash flow, category percentages, and insights accurately without inventing figures', async () => {
    const prismaMock: any = {
      financialProfile: {
        findUnique: jest.fn().mockResolvedValue({
          currency: 'USD',
          estimatedMonthlyIncome: 5000,
          estimatedMonthlyExpenses: 3000,
          declaredCurrentSavings: 10000,
          declaredExistingDebt: 1500,
        }),
      },
      transaction: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            { id: '1', type: 'INCOME', category: 'SALARY', description: 'Payroll', amount: 6000, date: new Date('2026-12-01'), frequency: 'MONTHLY', source: 'MANUAL', isRecurring: true, notes: null, statementId: null },
            { id: '2', type: 'EXPENSE', category: 'RENT', description: 'Rent', amount: 2000, date: new Date('2026-12-02'), frequency: null, source: 'MANUAL', isRecurring: true, notes: null, statementId: null },
            { id: '3', type: 'EXPENSE', category: 'SUBSCRIPTIONS', description: 'Netflix', amount: 50, date: new Date('2026-12-05'), frequency: null, source: 'MANUAL', isRecurring: true, notes: null, statementId: null },
          ])
          .mockResolvedValueOnce([]) // series
          .mockResolvedValueOnce([]), // recent
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 2400 } }),
        count: jest.fn().mockResolvedValue(3),
      },
    };

    const budgetsMock: any = {
      listWithUtilization: jest.fn().mockResolvedValue([
        {
          id: 'b1',
          category: 'RENT',
          monthlyLimit: 2000,
          spent: 2000,
          remaining: 0,
          utilizationPct: 100,
          alertThresholdPct: 80,
          status: 'EXCEEDED',
          month: 12,
          year: 2026,
        },
      ]),
    };

    const savingsMock: any = {
      list: jest.fn().mockResolvedValue([
        {
          id: 's1',
          name: 'Emergency Fund',
          targetAmount: 10000,
          currentAmount: 4000,
          completionPct: 40,
          targetDate: null,
          category: 'EMERGENCY_FUND',
          isCompleted: false,
        },
      ]),
    };

    const service = new DashboardService(
      prismaMock,
      budgetsMock,
      savingsMock,
      new TransactionsService(prismaMock),
      new InsightsService(),
    );

    const summary = await service.getSummary('user-1', 12, 2026);
    expect(summary.totals.recordedIncome).toBe(6000);
    expect(summary.totals.recordedExpenses).toBe(2050);
    expect(summary.totals.remainingCashFlow).toBe(3950);
    expect(summary.totals.totalSavingsProgress).toBe(4000);
    expect(summary.expenseBreakdown[0].category).toBe('RENT');
    expect(summary.insights.some((i) => i.type === 'TOP_SPENDING')).toBe(true);
    expect(summary.insights.some((i) => i.type === 'SUBSCRIPTIONS')).toBe(true);
  });
});
