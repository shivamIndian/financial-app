import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UserSummary } from '@nemo/shared';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByIdOrThrow(id: string): Promise<UserSummary> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        isDemo: true,
        onboardingCompleted: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return {
      ...user,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async deleteAccount(userId: string): Promise<{ deleted: boolean }> {
    await this.prisma.user.delete({
      where: { id: userId },
    });
    return { deleted: true };
  }
}
