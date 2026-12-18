import { BadRequestException, Injectable } from '@nestjs/common';
import { onboardingDataSchema } from '@nemo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { SaveOnboardingDto } from './dto/onboarding.dto';

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  async getProgress(userId: string) {
    const progress = await this.prisma.onboardingProgress.findUnique({
      where: { userId },
    });

    if (!progress) {
      return {
        currentStep: 0,
        completed: false,
        payload: {},
      };
    }

    return {
      currentStep: progress.currentStep,
      completed: progress.completed,
      payload: progress.payload,
      updatedAt: progress.updatedAt.toISOString(),
    };
  }

  async saveProgress(userId: string, dto: SaveOnboardingDto) {
    const saved = await this.prisma.onboardingProgress.upsert({
      where: { userId },
      create: {
        userId,
        currentStep: dto.currentStep,
        completed: Boolean(dto.completed),
        payload: dto.payload as never,
      },
      update: {
        currentStep: dto.currentStep,
        ...(dto.completed !== undefined ? { completed: dto.completed } : {}),
        payload: dto.payload as never,
      },
    });

    return {
      currentStep: saved.currentStep,
      completed: saved.completed,
      payload: saved.payload,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async completeOnboarding(userId: string, rawPayload: Record<string, unknown>) {
    const parsed = onboardingDataSchema.safeParse({
      ...rawPayload,
      completed: true,
      currentStep: 6,
    });

    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.issues[0]?.message ?? 'Invalid onboarding payload',
        details: parsed.error.issues,
      });
    }

    const data = parsed.data;
    const personal = data.personal;
    const income = data.income;
    const expenses = data.expenses;
    const commitments = data.commitments;

    const estimatedMonthlyIncome =
      (income?.monthlyIncome ?? 0) + (income?.additionalIncome ?? 0);

    const estimatedMonthlyExpenses = expenses
      ? expenses.rent +
        expenses.groceries +
        expenses.transportation +
        expenses.utilities +
        expenses.shopping +
        expenses.entertainment +
        expenses.subscriptions +
        expenses.healthcare +
        expenses.other +
        (commitments?.monthlyDebtRepayments ?? 0)
      : commitments?.monthlyDebtRepayments ?? 0;

    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    await this.prisma.$transaction(async (tx) => {
      await tx.onboardingProgress.upsert({
        where: { userId },
        create: {
          userId,
          currentStep: 6,
          completed: true,
          payload: data as never,
        },
        update: {
          currentStep: 6,
          completed: true,
          payload: data as never,
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: {
          onboardingCompleted: true,
          ...(personal?.fullName ? { fullName: personal.fullName } : {}),
        },
      });

      await tx.financialProfile.upsert({
        where: { userId },
        create: {
          userId,
          fullName: personal?.fullName ?? 'Nemo User',
          ageRange: personal?.ageRange,
          employmentStatus: personal?.employmentStatus,
          occupation: personal?.occupation,
          currency: personal?.currency ?? 'USD',
          estimatedMonthlyIncome,
          estimatedMonthlyExpenses,
          declaredCurrentSavings: commitments?.currentSavings ?? 0,
          declaredExistingDebt: commitments?.existingDebt ?? 0,
          monthlyDebtRepayments: commitments?.monthlyDebtRepayments ?? 0,
          goals: data.goals ?? [],
          challenges: data.challenges ?? [],
        },
        update: {
          ...(personal?.fullName ? { fullName: personal.fullName } : {}),
          ...(personal?.ageRange ? { ageRange: personal.ageRange } : {}),
          ...(personal?.employmentStatus ? { employmentStatus: personal.employmentStatus } : {}),
          ...(personal?.occupation !== undefined ? { occupation: personal.occupation } : {}),
          ...(personal?.currency ? { currency: personal.currency } : {}),
          estimatedMonthlyIncome,
          estimatedMonthlyExpenses,
          declaredCurrentSavings: commitments?.currentSavings ?? 0,
          declaredExistingDebt: commitments?.existingDebt ?? 0,
          monthlyDebtRepayments: commitments?.monthlyDebtRepayments ?? 0,
          goals: data.goals ?? [],
          challenges: data.challenges ?? [],
        },
      });

      // Optionally initialize monthly budgets from onboarding expense estimates if none exist
      if (expenses) {
        const existingBudgets = await tx.budget.count({
          where: { userId, month, year },
        });
        if (existingBudgets === 0) {
          const categoryPairs: Array<[string, number]> = [
            ['RENT', expenses.rent],
            ['GROCERIES', expenses.groceries],
            ['TRANSPORTATION', expenses.transportation],
            ['UTILITIES', expenses.utilities],
            ['SHOPPING', expenses.shopping],
            ['ENTERTAINMENT', expenses.entertainment],
            ['SUBSCRIPTIONS', expenses.subscriptions],
            ['HEALTHCARE', expenses.healthcare],
            ['OTHER', expenses.other],
          ];

          const toCreate = categoryPairs
            .filter(([, amt]) => amt > 0)
            .map(([category, monthlyLimit]) => ({
              userId,
              category,
              monthlyLimit,
              month,
              year,
              alertThresholdPct: 80,
            }));

          if (toCreate.length > 0) {
            await tx.budget.createMany({ data: toCreate });
          }
        }
      }
    });

    return {
      completed: true,
      estimatedMonthlyIncome,
      estimatedMonthlyExpenses,
    };
  }
}
