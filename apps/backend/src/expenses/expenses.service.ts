import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionsService } from '../transactions/transactions.service';
import { CreateExpenseDto, UpdateExpenseDto } from './dto/expense.dto';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactionsService: TransactionsService,
  ) {}

  list(
    userId: string,
    filters?: { category?: string; startDate?: string; endDate?: string; search?: string },
  ) {
    return this.transactionsService.list(userId, {
      type: 'EXPENSE',
      ...filters,
    });
  }

  async create(userId: string, dto: CreateExpenseDto) {
    const expenseDate = new Date(dto.date);
    const row = await this.prisma.transaction.create({
      data: {
        userId,
        type: 'EXPENSE',
        category: dto.category,
        description: dto.description.trim(),
        amount: dto.amount,
        date: expenseDate,
        source: 'MANUAL',
        isRecurring: Boolean(dto.isRecurring),
        notes: dto.notes?.trim(),
      },
    });

    await this.checkBudgetAlert(userId, dto.category, expenseDate);
    return this.transactionsService.toDto(row);
  }

  private async checkBudgetAlert(userId: string, category: string, expenseDate: Date) {
    const month = expenseDate.getMonth() + 1;
    const year = expenseDate.getFullYear();

    const budget = await this.prisma.budget.findUnique({
      where: {
        userId_category_month_year: { userId, category, month, year },
      },
    });
    if (!budget) return;

    const prefs = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });
    if (prefs && !prefs.budgetLimitsEnabled) return;

    const startDate = new Date(year, month - 1, 1, 0, 0, 0);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);
    const agg = await this.prisma.transaction.aggregate({
      where: {
        userId,
        type: 'EXPENSE',
        category,
        date: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
    });

    const spent = Number(agg._sum.amount ?? 0);
    const limit = Number(budget.monthlyLimit);
    if (limit <= 0) return;

    const pct = (spent / limit) * 100;
    if (pct >= 100) {
      await this.prisma.notificationLog.create({
        data: {
          userId,
          category: 'BUDGET_ALERT',
          title: `${category} budget exceeded`,
          body: `Recorded spending reached $${spent.toFixed(2)} against your $${limit.toFixed(2)} ${category} limit.`,
        },
      });
    } else if (pct >= budget.alertThresholdPct) {
      await this.prisma.notificationLog.create({
        data: {
          userId,
          category: 'BUDGET_ALERT',
          title: `${category} budget at ${Math.round(pct)}%`,
          body: `You have spent $${spent.toFixed(2)} of your $${limit.toFixed(2)} ${category} budget.`,
        },
      });
    }
  }

  async update(userId: string, id: string, dto: UpdateExpenseDto) {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId, type: 'EXPENSE' },
    });
    if (!existing) {
      throw new NotFoundException('Expense entry not found');
    }

    const updated = await this.prisma.transaction.update({
      where: { id },
      data: {
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
        ...(dto.date !== undefined ? { date: new Date(dto.date) } : {}),
        ...(dto.isRecurring !== undefined ? { isRecurring: dto.isRecurring } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
      },
    });
    return this.transactionsService.toDto(updated);
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId, type: 'EXPENSE' },
    });
    if (!existing) {
      throw new NotFoundException('Expense entry not found');
    }
    await this.prisma.transaction.delete({ where: { id } });
    return { deleted: true };
  }
}
