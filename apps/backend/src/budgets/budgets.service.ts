import { Injectable, NotFoundException } from '@nestjs/common';
import type { BudgetSummaryDto, ExpenseCategory } from '@nemo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateBudgetDto, UpsertBudgetDto } from './dto/budget.dto';

@Injectable()
export class BudgetsService {
  constructor(private readonly prisma: PrismaService) {}

  async listWithUtilization(
    userId: string,
    month?: number,
    year?: number,
  ): Promise<BudgetSummaryDto[]> {
    const now = new Date();
    const targetMonth = month ?? now.getMonth() + 1;
    const targetYear = year ?? now.getFullYear();

    const startDate = new Date(targetYear, targetMonth - 1, 1, 0, 0, 0);
    const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);

    const [budgets, expensesByCategory] = await Promise.all([
      this.prisma.budget.findMany({
        where: { userId, month: targetMonth, year: targetYear },
        orderBy: { category: 'asc' },
      }),
      this.prisma.transaction.groupBy({
        by: ['category'],
        where: {
          userId,
          type: 'EXPENSE',
          date: { gte: startDate, lte: endDate },
        },
        _sum: { amount: true },
      }),
    ]);

    const spentMap = new Map<string, number>();
    for (const row of expensesByCategory) {
      spentMap.set(row.category, Number(row._sum.amount ?? 0));
    }

    return budgets.map((b) => {
      const monthlyLimit = Number(b.monthlyLimit);
      const spent = Math.round((spentMap.get(b.category) ?? 0) * 100) / 100;
      const remaining = Math.round((monthlyLimit - spent) * 100) / 100;
      const utilizationPct =
        monthlyLimit > 0 ? Math.round((spent / monthlyLimit) * 1000) / 10 : 0;

      const status: BudgetSummaryDto['status'] =
        utilizationPct >= 100
          ? 'EXCEEDED'
          : utilizationPct >= b.alertThresholdPct
            ? 'NEAR_LIMIT'
            : 'ON_TRACK';

      return {
        id: b.id,
        category: b.category as ExpenseCategory,
        monthlyLimit,
        spent,
        remaining,
        utilizationPct,
        alertThresholdPct: b.alertThresholdPct,
        status,
        month: b.month,
        year: b.year,
      };
    });
  }

  async upsert(userId: string, dto: UpsertBudgetDto) {
    const now = new Date();
    const month = dto.month ?? now.getMonth() + 1;
    const year = dto.year ?? now.getFullYear();

    await this.prisma.budget.upsert({
      where: {
        userId_category_month_year: {
          userId,
          category: dto.category,
          month,
          year,
        },
      },
      create: {
        userId,
        category: dto.category,
        monthlyLimit: dto.monthlyLimit,
        month,
        year,
        alertThresholdPct: dto.alertThresholdPct ?? 80,
      },
      update: {
        monthlyLimit: dto.monthlyLimit,
        ...(dto.alertThresholdPct !== undefined
          ? { alertThresholdPct: dto.alertThresholdPct }
          : {}),
      },
    });

    const all = await this.listWithUtilization(userId, month, year);
    return all.find((b) => b.category === dto.category);
  }

  async update(userId: string, id: string, dto: UpdateBudgetDto) {
    const existing = await this.prisma.budget.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Budget not found');
    }

    const updated = await this.prisma.budget.update({
      where: { id },
      data: {
        ...(dto.monthlyLimit !== undefined ? { monthlyLimit: dto.monthlyLimit } : {}),
        ...(dto.alertThresholdPct !== undefined
          ? { alertThresholdPct: dto.alertThresholdPct }
          : {}),
      },
    });

    const all = await this.listWithUtilization(userId, updated.month, updated.year);
    return all.find((b) => b.id === updated.id);
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.budget.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Budget not found');
    }
    await this.prisma.budget.delete({ where: { id } });
    return { deleted: true };
  }
}
