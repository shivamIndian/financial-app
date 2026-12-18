import type {
  DataSource,
  ExpenseCategory,
  IncomeCategory,
  NemoState,
  PaymentFrequency,
  StatementStatus,
} from './constants';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  isDemo: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: UserSummary;
  tokens: AuthTokens;
}

export interface FinancialProfileDto {
  id: string;
  userId: string;
  fullName: string;
  ageRange?: string | null;
  employmentStatus?: string | null;
  occupation?: string | null;
  currency: string;
  estimatedMonthlyIncome: number;
  estimatedMonthlyExpenses: number;
  declaredCurrentSavings: number;
  declaredExistingDebt: number;
  monthlyDebtRepayments: number;
  goals: string[];
  challenges: string[];
}

export interface TransactionItemDto {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  category: IncomeCategory | ExpenseCategory;
  description: string;
  amount: number;
  date: string;
  frequency?: PaymentFrequency | null;
  source: DataSource;
  isRecurring: boolean;
  notes?: string | null;
  statementId?: string | null;
}

export interface BudgetSummaryDto {
  id: string;
  category: ExpenseCategory;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  utilizationPct: number;
  alertThresholdPct: number;
  status: 'ON_TRACK' | 'NEAR_LIMIT' | 'EXCEEDED';
  month: number;
  year: number;
}

export interface SavingsGoalDto {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  completionPct: number;
  targetDate?: string | null;
  category: string;
  isCompleted: boolean;
}

export interface FinancialInsightDto {
  id: string;
  type: 'TOP_SPENDING' | 'BUDGET_ALERT' | 'SUBSCRIPTIONS' | 'CASH_FLOW' | 'SAVINGS_OPPORTUNITY' | 'TREND';
  severity: 'positive' | 'info' | 'warning';
  title: string;
  message: string;
  metricValue?: number;
  category?: string;
}

export interface DashboardSummaryDto {
  month: number;
  year: number;
  currency: string;
  dataBasis: {
    hasRecordedTransactions: boolean;
    hasOnboardingEstimates: boolean;
    recordedTransactionCount: number;
  };
  totals: {
    recordedIncome: number;
    recordedExpenses: number;
    estimatedMonthlyIncome: number;
    estimatedMonthlyExpenses: number;
    effectiveMonthlyIncome: number;
    effectiveMonthlyExpenses: number;
    remainingCashFlow: number;
    totalSavingsProgress: number;
    declaredCurrentSavings: number;
    declaredExistingDebt: number;
    budgetLimitTotal: number;
    budgetSpentTotal: number;
    budgetUtilizationPct: number;
  };
  monthlySeries: Array<{
    label: string;
    month: number;
    year: number;
    income: number;
    expenses: number;
  }>;
  expenseBreakdown: Array<{
    category: ExpenseCategory;
    amount: number;
    percentage: number;
    color: string;
  }>;
  budgets: BudgetSummaryDto[];
  savingsGoals: SavingsGoalDto[];
  recentTransactions: TransactionItemDto[];
  insights: FinancialInsightDto[];
}

export interface ExtractedStatementTransactionDto {
  tempId: string;
  date: string;
  description: string;
  amount: number;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  confidence: number;
  selected: boolean;
}

export interface StatementUploadResultDto {
  statementId: string;
  filename: string;
  status: StatementStatus;
  pageCount: number;
  extractedCount: number;
  errorMessage?: string | null;
  summary?: {
    totalCredits: number;
    totalDebits: number;
    detectedIncomeCount: number;
    detectedExpenseCount: number;
  } | null;
  transactions: ExtractedStatementTransactionDto[];
}

export interface NemoChatMessageDto {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  nemoState?: NemoState;
  isDemoFallback?: boolean;
  verifiedMetrics?: Record<string, unknown> | null;
  createdAt: string;
}

export interface ConversationDto {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessagePreview?: string;
  messageCount: number;
}
