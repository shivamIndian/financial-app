import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionsService } from '../transactions/transactions.service';
import { CreateIncomeDto, UpdateIncomeDto } from './dto/income.dto';

@Injectable()
export class IncomeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactionsService: TransactionsService,
  ) {}

  list(userId: string) {
    return this.transactionsService.list(userId, { type: 'INCOME' });
  }

  async create(userId: string, dto: CreateIncomeDto) {
    const row = await this.prisma.transaction.create({
      data: {
        userId,
        type: 'INCOME',
        category: dto.category,
        description: dto.source.trim(),
        amount: dto.amount,
        frequency: dto.frequency ?? 'MONTHLY',
        date: new Date(dto.date),
        source: 'MANUAL',
        isRecurring: (dto.frequency ?? 'MONTHLY') !== 'ONE_TIME',
        notes: dto.notes?.trim(),
      },
    });
    return this.transactionsService.toDto(row);
  }

  async update(userId: string, id: string, dto: UpdateIncomeDto) {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId, type: 'INCOME' },
    });
    if (!existing) {
      throw new NotFoundException('Income entry not found');
    }

    const updated = await this.prisma.transaction.update({
      where: { id },
      data: {
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.source !== undefined ? { description: dto.source.trim() } : {}),
        ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
        ...(dto.frequency !== undefined
          ? { frequency: dto.frequency, isRecurring: dto.frequency !== 'ONE_TIME' }
          : {}),
        ...(dto.date !== undefined ? { date: new Date(dto.date) } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
      },
    });
    return this.transactionsService.toDto(updated);
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId, type: 'INCOME' },
    });
    if (!existing) {
      throw new NotFoundException('Income entry not found');
    }
    await this.prisma.transaction.delete({ where: { id } });
    return { deleted: true };
  }
}
