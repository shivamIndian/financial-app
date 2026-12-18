export const NEMO_STATES = [
  'welcome',
  'idle',
  'listening',
  'thinking',
  'talking',
  'happy',
  'celebration',
  'warning',
] as const;

export type NemoState = (typeof NEMO_STATES)[number];

export const EXPENSE_CATEGORIES = [
  'RENT',
  'GROCERIES',
  'TRANSPORTATION',
  'UTILITIES',
  'SHOPPING',
  'ENTERTAINMENT',
  'SUBSCRIPTIONS',
  'HEALTHCARE',
  'DINING',
  'DEBT_REPAYMENT',
  'OTHER',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const INCOME_CATEGORIES = [
  'SALARY',
  'FREELANCE',
  'BUSINESS',
  'INVESTMENTS',
  'RENTAL',
  'BONUS',
  'OTHER',
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];

export const PAYMENT_FREQUENCIES = [
  'WEEKLY',
  'BIWEEKLY',
  'MONTHLY',
  'QUARTERLY',
  'ANNUALLY',
  'ONE_TIME',
] as const;

export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

export const DATA_SOURCES = [
  'MANUAL',
  'STATEMENT_PDF',
  'ONBOARDING_ESTIMATE',
] as const;

export type DataSource = (typeof DATA_SOURCES)[number];

export const STATEMENT_STATUSES = [
  'UPLOADING',
  'PROCESSING',
  'REVIEW_PENDING',
  'COMPLETED',
  'FAILED',
] as const;

export type StatementStatus = (typeof STATEMENT_STATUSES)[number];

export const AGE_RANGES = [
  '18-24',
  '25-34',
  '35-44',
  '45-54',
  '55-64',
  '65+',
] as const;

export const EMPLOYMENT_STATUSES = [
  'EMPLOYED_FULL_TIME',
  'EMPLOYED_PART_TIME',
  'SELF_EMPLOYED',
  'STUDENT',
  'UNEMPLOYED',
  'RETIRED',
] as const;

export const FINANCIAL_GOALS_OPTIONS = [
  'EMERGENCY_FUND',
  'SAVING_MONEY',
  'REDUCING_DEBT',
  'CONTROLLING_EXPENSES',
  'SAVING_FOR_PURCHASE',
] as const;

export const FINANCIAL_CHALLENGES_OPTIONS = [
  'OVERSPENDING',
  'DIFFICULTY_SAVING',
  'UNPLANNED_EXPENSES',
  'NO_FINANCIAL_PLANNING',
] as const;

export const CATEGORY_LABELS: Record<string, string> = {
  RENT: 'Rent & Housing',
  GROCERIES: 'Groceries',
  TRANSPORTATION: 'Transportation',
  UTILITIES: 'Utilities',
  SHOPPING: 'Shopping',
  ENTERTAINMENT: 'Entertainment',
  SUBSCRIPTIONS: 'Subscriptions',
  HEALTHCARE: 'Healthcare',
  DINING: 'Dining Out',
  DEBT_REPAYMENT: 'Debt Repayment',
  OTHER: 'Other',
  SALARY: 'Salary',
  FREELANCE: 'Freelance',
  BUSINESS: 'Business',
  INVESTMENTS: 'Investments',
  RENTAL: 'Rental Income',
  BONUS: 'Bonus',
};

export const CATEGORY_COLORS: Record<string, string> = {
  RENT: '#0F1D3A',
  GROCERIES: '#14B8A6',
  TRANSPORTATION: '#3B82F6',
  UTILITIES: '#F59E0B',
  SHOPPING: '#EC4899',
  ENTERTAINMENT: '#8B5CF6',
  SUBSCRIPTIONS: '#F97066',
  HEALTHCARE: '#10B981',
  DINING: '#F97316',
  DEBT_REPAYMENT: '#6366F1',
  OTHER: '#64748B',
};
