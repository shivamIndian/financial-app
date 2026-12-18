import { Injectable, NotFoundException } from '@nestjs/common';
import type { FinancialProfileDto } from '@nemo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<FinancialProfileDto> {
    const profile = await this.prisma.financialProfile.findUnique({
      where: { userId },
    });
    if (!profile) {
      throw new NotFoundException('Financial profile not found');
    }

    return {
      id: profile.id,
      userId: profile.userId,
      fullName: profile.fullName,
      ageRange: profile.ageRange,
      employmentStatus: profile.employmentStatus,
      occupation: profile.occupation,
      currency: profile.currency,
      estimatedMonthlyIncome: Number(profile.estimatedMonthlyIncome),
      estimatedMonthlyExpenses: Number(profile.estimatedMonthlyExpenses),
      declaredCurrentSavings: Number(profile.declaredCurrentSavings),
      declaredExistingDebt: Number(profile.declaredExistingDebt),
      monthlyDebtRepayments: Number(profile.monthlyDebtRepayments),
      goals: profile.goals,
      challenges: profile.challenges,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<FinancialProfileDto> {
    await this.prisma.financialProfile.upsert({
      where: { userId },
      create: {
        userId,
        fullName: dto.fullName ?? 'Nemo User',
        ageRange: dto.ageRange,
        employmentStatus: dto.employmentStatus,
        occupation: dto.occupation,
        currency: dto.currency ?? 'USD',
        estimatedMonthlyIncome: dto.estimatedMonthlyIncome ?? 0,
        estimatedMonthlyExpenses: dto.estimatedMonthlyExpenses ?? 0,
        declaredCurrentSavings: dto.declaredCurrentSavings ?? 0,
        declaredExistingDebt: dto.declaredExistingDebt ?? 0,
        monthlyDebtRepayments: dto.monthlyDebtRepayments ?? 0,
        goals: dto.goals ?? [],
        challenges: dto.challenges ?? [],
      },
      update: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.ageRange !== undefined ? { ageRange: dto.ageRange } : {}),
        ...(dto.employmentStatus !== undefined ? { employmentStatus: dto.employmentStatus } : {}),
        ...(dto.occupation !== undefined ? { occupation: dto.occupation } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.estimatedMonthlyIncome !== undefined
          ? { estimatedMonthlyIncome: dto.estimatedMonthlyIncome }
          : {}),
        ...(dto.estimatedMonthlyExpenses !== undefined
          ? { estimatedMonthlyExpenses: dto.estimatedMonthlyExpenses }
          : {}),
        ...(dto.declaredCurrentSavings !== undefined
          ? { declaredCurrentSavings: dto.declaredCurrentSavings }
          : {}),
        ...(dto.declaredExistingDebt !== undefined
          ? { declaredExistingDebt: dto.declaredExistingDebt }
          : {}),
        ...(dto.monthlyDebtRepayments !== undefined
          ? { monthlyDebtRepayments: dto.monthlyDebtRepayments }
          : {}),
        ...(dto.goals !== undefined ? { goals: dto.goals } : {}),
        ...(dto.challenges !== undefined ? { challenges: dto.challenges } : {}),
      },
    });

    if (dto.fullName) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { fullName: dto.fullName },
      });
    }

    return this.getProfile(userId);
  }
}
