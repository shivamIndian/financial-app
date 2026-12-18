import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const demoEmail = 'demo@nemo.app';
  const passwordHash = await bcrypt.hash('DemoNemo123', 12);

  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (existing) {
    console.log('Demo user already seeded:', demoEmail);
    return;
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed

  const monthDate = (monthsAgo: number, day: number) =>
    new Date(currentYear, currentMonth - monthsAgo, Math.min(day, 28), 10, 0, 0);

  const user = await prisma.user.create({
    data: {
      email: demoEmail,
      passwordHash,
      fullName: 'Alex Rivera (Demo)',
      isDemo: true,
      onboardingCompleted: true,
      financialProfile: {
        create: {
          fullName: 'Alex Rivera',
          ageRange: '25-34',
          employmentStatus: 'EMPLOYED_FULL_TIME',
          occupation: 'Product Designer',
          currency: 'USD',
          estimatedMonthlyIncome: 6200,
          estimatedMonthlyExpenses: 3850,
          declaredCurrentSavings: 14500,
          declaredExistingDebt: 4200,
          monthlyDebtRepayments: 280,
          goals: ['EMERGENCY_FUND', 'SAVING_MONEY', 'CONTROLLING_EXPENSES'],
          challenges: ['OVERSPENDING', 'UNPLANNED_EXPENSES'],
        },
      },
      onboardingProgress: {
        create: {
          currentStep: 6,
          completed: true,
          payload: {
            personal: {
              fullName: 'Alex Rivera',
              ageRange: '25-34',
              employmentStatus: 'EMPLOYED_FULL_TIME',
              occupation: 'Product Designer',
              currency: 'USD',
            },
            income: {
              monthlyIncome: 5800,
              incomeSources: ['Primary Salary', 'Freelance UI'],
              payFrequency: 'MONTHLY',
              additionalIncome: 400,
            },
          },
        },
      },
      notificationPreference: {
        create: {
          budgetLimitsEnabled: true,
          savingsMilestonesEnabled: true,
          monthlySummaryEnabled: true,
          remindersEnabled: true,
        },
      },
    },
  });

  // Seed 3 months of realistic income & expenses
  const transactionsData = [
    // Current month
    { type: 'INCOME' as const, category: 'SALARY', description: 'Northstar Studio Payroll', amount: 5800, date: monthDate(0, 1), frequency: 'MONTHLY', source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'INCOME' as const, category: 'FREELANCE', description: 'Design System Consultation', amount: 650, date: monthDate(0, 9), frequency: 'ONE_TIME', source: 'MANUAL' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'RENT', description: 'Harborview Apartments Rent', amount: 1850, date: monthDate(0, 2), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'GROCERIES', description: 'Trader Joe’s Market', amount: 245.6, date: monthDate(0, 4), source: 'STATEMENT_PDF' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'GROCERIES', description: 'Whole Foods Organic', amount: 198.4, date: monthDate(0, 11), source: 'MANUAL' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'UTILITIES', description: 'City Electric & Fiber Internet', amount: 175.0, date: monthDate(0, 5), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'SUBSCRIPTIONS', description: 'Spotify Family', amount: 16.99, date: monthDate(0, 6), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'SUBSCRIPTIONS', description: 'Netflix Ultra HD', amount: 22.99, date: monthDate(0, 7), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'SUBSCRIPTIONS', description: 'Figma & Cloud Storage', amount: 34.99, date: monthDate(0, 8), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'DINING', description: 'Blue Bottle & Ramen Bar', amount: 142.5, date: monthDate(0, 10), source: 'MANUAL' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'TRANSPORTATION', description: 'Metro Transit Pass & Rideshare', amount: 138.0, date: monthDate(0, 12), source: 'STATEMENT_PDF' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'SHOPPING', description: 'Uniqlo & Home Office Gear', amount: 312.0, date: monthDate(0, 13), source: 'MANUAL' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'DEBT_REPAYMENT', description: 'Student Loan Auto-Pay', amount: 280.0, date: monthDate(0, 14), source: 'STATEMENT_PDF' as const, isRecurring: true },

    // Last month (1 month ago)
    { type: 'INCOME' as const, category: 'SALARY', description: 'Northstar Studio Payroll', amount: 5800, date: monthDate(1, 1), frequency: 'MONTHLY', source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'RENT', description: 'Harborview Apartments Rent', amount: 1850, date: monthDate(1, 2), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'GROCERIES', description: 'Monthly Groceries Combined', amount: 465.0, date: monthDate(1, 10), source: 'STATEMENT_PDF' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'UTILITIES', description: 'City Electric & Fiber Internet', amount: 168.0, date: monthDate(1, 5), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'DINING', description: 'Restaurants & Coffee', amount: 290.0, date: monthDate(1, 16), source: 'MANUAL' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'SUBSCRIPTIONS', description: 'Streaming & Cloud Apps', amount: 74.97, date: monthDate(1, 8), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'HEALTHCARE', description: 'Dental Checkup Copay', amount: 115.0, date: monthDate(1, 19), source: 'MANUAL' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'DEBT_REPAYMENT', description: 'Student Loan Auto-Pay', amount: 280.0, date: monthDate(1, 14), source: 'STATEMENT_PDF' as const, isRecurring: true },

    // 2 months ago
    { type: 'INCOME' as const, category: 'SALARY', description: 'Northstar Studio Payroll', amount: 5800, date: monthDate(2, 1), frequency: 'MONTHLY', source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'INCOME' as const, category: 'BONUS', description: 'Quarterly Performance Bonus', amount: 900, date: monthDate(2, 15), frequency: 'ONE_TIME', source: 'MANUAL' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'RENT', description: 'Harborview Apartments Rent', amount: 1850, date: monthDate(2, 2), source: 'STATEMENT_PDF' as const, isRecurring: true },
    { type: 'EXPENSE' as const, category: 'GROCERIES', description: 'Monthly Groceries', amount: 420.0, date: monthDate(2, 12), source: 'STATEMENT_PDF' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'ENTERTAINMENT', description: 'Concert & Weekend Trip', amount: 380.0, date: monthDate(2, 20), source: 'MANUAL' as const, isRecurring: false },
    { type: 'EXPENSE' as const, category: 'UTILITIES', description: 'City Electric & Fiber Internet', amount: 162.0, date: monthDate(2, 5), source: 'STATEMENT_PDF' as const, isRecurring: true },
  ];

  await prisma.transaction.createMany({
    data: transactionsData.map((t) => ({
      ...t,
      userId: user.id,
    })),
  });

  // Current month budgets
  const budgetMonth = currentMonth + 1;
  await prisma.budget.createMany({
    data: [
      { userId: user.id, category: 'RENT', monthlyLimit: 1850, month: budgetMonth, year: currentYear, alertThresholdPct: 95 },
      { userId: user.id, category: 'GROCERIES', monthlyLimit: 500, month: budgetMonth, year: currentYear, alertThresholdPct: 80 },
      { userId: user.id, category: 'DINING', monthlyLimit: 200, month: budgetMonth, year: currentYear, alertThresholdPct: 80 },
      { userId: user.id, category: 'SHOPPING', monthlyLimit: 250, month: budgetMonth, year: currentYear, alertThresholdPct: 80 },
      { userId: user.id, category: 'SUBSCRIPTIONS', monthlyLimit: 80, month: budgetMonth, year: currentYear, alertThresholdPct: 85 },
      { userId: user.id, category: 'TRANSPORTATION', monthlyLimit: 180, month: budgetMonth, year: currentYear, alertThresholdPct: 80 },
    ],
  });

  // Savings goals
  await prisma.savingsGoal.createMany({
    data: [
      {
        userId: user.id,
        name: '6-Month Emergency Fund',
        targetAmount: 18000,
        currentAmount: 14500,
        targetDate: new Date(currentYear + 1, 5, 1),
        category: 'EMERGENCY_FUND',
      },
      {
        userId: user.id,
        name: 'Tokyo Autumn Trip',
        targetAmount: 3500,
        currentAmount: 2150,
        targetDate: new Date(currentYear + 1, 9, 15),
        category: 'TRAVEL',
      },
      {
        userId: user.id,
        name: 'Workstation Upgrade',
        targetAmount: 2200,
        currentAmount: 2200,
        targetDate: new Date(currentYear, currentMonth, 1),
        category: 'TECH',
        isCompleted: true,
      },
    ],
  });

  // Conversation starter
  await prisma.conversation.create({
    data: {
      userId: user.id,
      title: 'Monthly Cash Flow Check-In',
      messages: {
        create: [
          {
            userId: user.id,
            role: 'ASSISTANT',
            content:
              'Hi Alex! I am Nemo, your AI financial companion. I have synced your verified transactions and budgets for this month. Ask me anything about your spending, subscriptions, or savings goals!',
            nemoState: 'welcome',
            isDemoFallback: true,
          },
        ],
      },
    },
  });

  await prisma.notificationLog.createMany({
    data: [
      {
        userId: user.id,
        category: 'BUDGET_ALERT',
        title: 'Shopping budget exceeded',
        body: 'You have spent $312.00 against your $250.00 Shopping budget this month.',
      },
      {
        userId: user.id,
        category: 'SAVINGS_MILESTONE',
        title: 'Workstation Upgrade goal reached!',
        body: 'Congratulations! Your Workstation Upgrade goal hit 100% ($2,200 / $2,200).',
      },
    ],
  });

  console.log('Seeded Nemo demo user:', demoEmail);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
