import { Injectable, NotFoundException } from '@nestjs/common';
import type { ConversationDto, NemoChatMessageDto, NemoState } from '@nemo/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<ConversationDto[]> {
    const rows = await this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: {
          select: { messages: true },
        },
      },
    });

    return rows.map((c) => ({
      id: c.id,
      title: c.title,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      lastMessagePreview: c.messages[0]?.content.slice(0, 90),
      messageCount: c._count.messages,
    }));
  }

  async create(userId: string, title?: string): Promise<ConversationDto> {
    const created = await this.prisma.conversation.create({
      data: {
        userId,
        title: title?.trim() || 'New Nemo Conversation',
      },
    });

    return {
      id: created.id,
      title: created.title,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
      messageCount: 0,
    };
  }

  async getMessages(userId: string, conversationId: string): Promise<NemoChatMessageDto[]> {
    const convo = await this.prisma.conversation.findFirst({
      where: { id: conversationId, userId },
    });
    if (!convo) {
      throw new NotFoundException('Conversation not found');
    }

    const messages = await this.prisma.conversationMessage.findMany({
      where: { conversationId, userId },
      orderBy: { createdAt: 'asc' },
    });

    return messages.map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      role: m.role,
      content: m.content,
      nemoState: (m.nemoState as NemoState) ?? 'talking',
      isDemoFallback: m.isDemoFallback,
      verifiedMetrics: (m.verifiedMetrics as Record<string, unknown> | null) ?? null,
      createdAt: m.createdAt.toISOString(),
    }));
  }

  async remove(userId: string, conversationId: string): Promise<{ deleted: boolean }> {
    const convo = await this.prisma.conversation.findFirst({
      where: { id: conversationId, userId },
    });
    if (!convo) {
      throw new NotFoundException('Conversation not found');
    }

    await this.prisma.conversation.delete({ where: { id: conversationId } });
    return { deleted: true };
  }
}
