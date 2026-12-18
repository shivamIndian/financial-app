import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import type { AuthResponse, AuthTokens, UserSummary } from '@nemo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import type { JwtPayload } from './strategies/jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private toUserSummary(user: {
    id: string;
    email: string;
    fullName: string;
    isDemo: boolean;
    onboardingCompleted: boolean;
    createdAt: Date;
  }): UserSummary {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isDemo: user.isDemo,
      onboardingCompleted: user.onboardingCompleted,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private async issueTokens(userId: string, email: string): Promise<AuthTokens> {
    const accessSecret = this.configService.get<string>('JWT_ACCESS_SECRET', 'dev-access-secret');
    const refreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET', 'dev-refresh-secret');
    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m');
    const refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');

    const jti = randomUUID();
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, email, type: 'access' } satisfies JwtPayload,
        { secret: accessSecret, expiresIn: accessExpiresIn as never },
      ),
      this.jwtService.signAsync(
        { sub: userId, email, type: 'refresh', jti },
        { secret: refreshSecret, expiresIn: refreshExpiresIn as never },
      ),
    ]);

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const fullName = dto.fullName.trim();

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          fullName,
          isDemo: false,
          onboardingCompleted: false,
        },
      });

      await tx.financialProfile.create({
        data: {
          userId: created.id,
          fullName,
          currency: 'USD',
        },
      });

      await tx.onboardingProgress.create({
        data: {
          userId: created.id,
          currentStep: 0,
          completed: false,
          payload: {
            personal: {
              fullName,
            },
          },
        },
      });

      await tx.notificationPreference.create({
        data: {
          userId: created.id,
        },
      });

      return created;
    });

    const tokens = await this.issueTokens(user.id, user.email);
    return {
      user: this.toUserSummary(user),
      tokens,
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.issueTokens(user.id, user.email);
    return {
      user: this.toUserSummary(user),
      tokens,
    };
  }

  async refresh(refreshToken: string): Promise<AuthResponse> {
    const refreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET', 'dev-refresh-secret');
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid token type');
    }

    const tokenHash = this.hashToken(refreshToken);
    const storedToken = await this.prisma.refreshToken.findFirst({
      where: {
        userId: payload.sub,
        tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Refresh token has been revoked or expired');
    }

    await this.prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.issueTokens(storedToken.user.id, storedToken.user.email);
    return {
      user: this.toUserSummary(storedToken.user),
      tokens,
    };
  }

  async logout(userId: string, refreshToken?: string): Promise<{ loggedOut: boolean }> {
    if (refreshToken) {
      const tokenHash = this.hashToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { userId, tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { loggedOut: true };
  }
}
