import { Injectable, NotFoundException } from '@nestjs/common';
import type { TransactionItemDto } from '@nemo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionQueryDto } from './dto/transaction-query.dto';

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  toDto(row: {
    id: string;
    type: 'INCOME' | 'EXPENSE';
    category: string;
    description: string;
    amount: unknown;
    date: Date;
    frequency: string | null;
    source: 'MANUAL' | 'STATEMENT_PDF' | 'ONBOARDING_ESTIMATE';
    isRecurring: boolean;
    notes: string | null;
    statementId: string | null;
  }): TransactionItemDto {
    return {
      id: row.id,
      type: row.type,
      category: row.category as TransactionItemDto['category'],
      description: row.description,
      amount: Number(row.amount),
      date: row.date.toISOString(),
      frequency: (row.frequency as TransactionItemDto['frequency']) ?? null,
      source: row.source,
      isRecurring: row.isRecurring,
      notes: row.notes,
      statementId: row.statementId,
    };
  }

  async list(userId: string, query: TransactionQueryDto): Promise<TransactionItemDto[]> {
    const where: Record<string, unknown> = { userId };
    if (query.type) where.type = query.type;
    if (query.category) where.category = query.category;
    if (query.startDate || query.endDate) {
      where.date = {
        ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
        ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
      };
    }
    if (query.search) {
      where.description = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    const rows = await this.prisma.transaction.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });

    return rows.map((r) => this.toDto(r));
  }

  async remove(userId: string, id: string): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Transaction not found');
    }
    await this.prisma.transaction.delete({ where: { id } });
    return { deleted: true };
  }
}
