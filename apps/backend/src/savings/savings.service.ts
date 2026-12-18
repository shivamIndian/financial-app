import { Injectable, NotFoundException } from '@nestjs/common';
import type { SavingsGoalDto } from '@nemo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSavingsGoalDto, UpdateSavingsGoalDto } from './dto/savings.dto';

@Injectable()
export class SavingsService {
  constructor(private readonly prisma: PrismaService) {}

  private toDto(row: {
    id: string;
    name: string;
    targetAmount: unknown;
    currentAmount: unknown;
    targetDate: Date | null;
    category: string;
    isCompleted: boolean;
  }): SavingsGoalDto {
    const targetAmount = Number(row.targetAmount);
    const currentAmount = Number(row.currentAmount);
    const completionPct =
      targetAmount > 0
        ? Math.min(100, Math.round((currentAmount / targetAmount) * 1000) / 10)
        : 0;

    return {
      id: row.id,
      name: row.name,
      targetAmount,
      currentAmount,
      completionPct,
      targetDate: row.targetDate ? row.targetDate.toISOString() : null,
      category: row.category,
      isCompleted: row.isCompleted || currentAmount >= targetAmount,
    };
  }

  async list(userId: string): Promise<SavingsGoalDto[]> {
    const rows = await this.prisma.savingsGoal.findMany({
      where: { userId },
      orderBy: [{ isCompleted: 'asc' }, { createdAt: 'desc' }],
    });
    return rows.map((r) => this.toDto(r));
  }

  async create(userId: string, dto: CreateSavingsGoalDto): Promise<SavingsGoalDto> {
    const currentAmount = dto.currentAmount ?? 0;
    const isCompleted = currentAmount >= dto.targetAmount;

    const row = await this.prisma.savingsGoal.create({
      data: {
        userId,
        name: dto.name.trim(),
        targetAmount: dto.targetAmount,
        currentAmount,
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        category: dto.category ?? 'GENERAL',
        isCompleted,
      },
    });
    return this.toDto(row);
  }

  async update(userId: string, id: string, dto: UpdateSavingsGoalDto): Promise<SavingsGoalDto> {
    const existing = await this.prisma.savingsGoal.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Savings goal not found');
    }

    const nextTarget = dto.targetAmount ?? Number(existing.targetAmount);
    const nextCurrent = dto.currentAmount ?? Number(existing.currentAmount);
    const isCompleted = nextCurrent >= nextTarget;

    const updated = await this.prisma.savingsGoal.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.targetAmount !== undefined ? { targetAmount: dto.targetAmount } : {}),
        ...(dto.currentAmount !== undefined ? { currentAmount: dto.currentAmount } : {}),
        ...(dto.targetDate !== undefined ? { targetDate: new Date(dto.targetDate) } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        isCompleted,
      },
    });

    return this.toDto(updated);
  }

  async contribute(userId: string, id: string, amount: number): Promise<{
    goal: SavingsGoalDto;
    milestoneReached: number | null;
  }> {
    const existing = await this.prisma.savingsGoal.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Savings goal not found');
    }

    const prevPct =
      Number(existing.targetAmount) > 0
        ? (Number(existing.currentAmount) / Number(existing.targetAmount)) * 100
        : 0;
    const nextCurrent = Math.round((Number(existing.currentAmount) + amount) * 100) / 100;
    const target = Number(existing.targetAmount);
    const nextPct = target > 0 ? (nextCurrent / target) * 100 : 0;
    const isCompleted = nextCurrent >= target;

    const updated = await this.prisma.savingsGoal.update({
      where: { id },
      data: {
        currentAmount: nextCurrent,
        isCompleted,
      },
    });

    let milestoneReached: number | null = null;
    for (const threshold of [100, 75, 50]) {
      if (prevPct < threshold && nextPct >= threshold) {
        milestoneReached = threshold;
        break;
      }
    }

    if (milestoneReached !== null) {
      const prefs = await this.prisma.notificationPreference.findUnique({
        where: { userId },
      });
      if (!prefs || prefs.savingsMilestonesEnabled) {
        await this.prisma.notificationLog.create({
          data: {
            userId,
            category: 'SAVINGS_MILESTONE',
            title:
              milestoneReached === 100
                ? `${updated.name} goal reached!`
                : `${updated.name} hit ${milestoneReached}%!`,
            body: `You reached $${nextCurrent.toLocaleString()} toward your $${target.toLocaleString()} ${updated.name} goal.`,
          },
        });
      }
    }

    return {
      goal: this.toDto(updated),
      milestoneReached,
    };
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.savingsGoal.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Savings goal not found');
    }
    await this.prisma.savingsGoal.delete({ where: { id } });
    return { deleted: true };
  }
}
