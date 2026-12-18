import { z } from 'zod';
import {
  AGE_RANGES,
  EMPLOYMENT_STATUSES,
  EXPENSE_CATEGORIES,
  FINANCIAL_CHALLENGES_OPTIONS,
  FINANCIAL_GOALS_OPTIONS,
  INCOME_CATEGORIES,
  PAYMENT_FREQUENCIES,
} from './constants';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: passwordSchema,
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const onboardingDataSchema = z.object({
  currentStep: z.number().int().min(0).max(6).default(0),
  completed: z.boolean().default(false),
  personal: z
    .object({
      fullName: z.string().trim().min(2).max(80),
      ageRange: z.enum(AGE_RANGES),
      employmentStatus: z.enum(EMPLOYMENT_STATUSES),
      occupation: z.string().trim().max(100).optional().default(''),
      currency: z.string().trim().min(3).max(3).default('USD'),
    })
    .optional(),
  income: z
    .object({
      monthlyIncome: z.number().min(0),
      incomeSources: z.array(z.string()).default([]),
      payFrequency: z.enum(PAYMENT_FREQUENCIES).default('MONTHLY'),
      additionalIncome: z.number().min(0).default(0),
    })
    .optional(),
  expenses: z
    .object({
      rent: z.number().min(0).default(0),
      groceries: z.number().min(0).default(0),
      transportation: z.number().min(0).default(0),
      utilities: z.number().min(0).default(0),
      shopping: z.number().min(0).default(0),
      entertainment: z.number().min(0).default(0),
      subscriptions: z.number().min(0).default(0),
      healthcare: z.number().min(0).default(0),
      other: z.number().min(0).default(0),
    })
    .optional(),
  commitments: z
    .object({
      currentSavings: z.number().min(0).default(0),
      existingDebt: z.number().min(0).default(0),
      monthlyDebtRepayments: z.number().min(0).default(0),
      otherCommitments: z.string().trim().max(300).optional().default(''),
    })
    .optional(),
  goals: z.array(z.enum(FINANCIAL_GOALS_OPTIONS)).optional(),
  challenges: z.array(z.enum(FINANCIAL_CHALLENGES_OPTIONS)).optional(),
});

export const incomeInputSchema = z.object({
  category: z.enum(INCOME_CATEGORIES),
  source: z.string().trim().min(1, 'Income source is required').max(120),
  amount: z.number().positive('Amount must be greater than 0'),
  frequency: z.enum(PAYMENT_FREQUENCIES).default('MONTHLY'),
  date: z.string().min(1, 'Date is required'),
  notes: z.string().trim().max(300).optional(),
});

export const expenseInputSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  description: z.string().trim().min(1, 'Description is required').max(160),
  amount: z.number().positive('Amount must be greater than 0'),
  date: z.string().min(1, 'Date is required'),
  isRecurring: z.boolean().optional().default(false),
  notes: z.string().trim().max(300).optional(),
});

export const budgetInputSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  monthlyLimit: z.number().positive('Monthly limit must be greater than 0'),
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().min(2020).max(2100).optional(),
  alertThresholdPct: z.number().int().min(50).max(100).default(80),
});

export const savingsGoalInputSchema = z.object({
  name: z.string().trim().min(2, 'Goal name is required').max(100),
  targetAmount: z.number().positive('Target amount must be greater than 0'),
  currentAmount: z.number().min(0).default(0),
  targetDate: z.string().optional(),
  category: z.string().trim().max(50).optional().default('GENERAL'),
});

export const chatMessageInputSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty').max(2000),
});
