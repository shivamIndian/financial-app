import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let authService: AuthService;
  let prismaMock: any;
  let jwtService: JwtService;

  beforeEach(() => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      financialProfile: { create: jest.fn() },
      onboardingProgress: { create: jest.fn() },
      notificationPreference: { create: jest.fn() },
      refreshToken: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    jwtService = new JwtService({});
    const configService = new ConfigService({
      JWT_ACCESS_SECRET: 'test-access-secret-1234567890123456',
      JWT_REFRESH_SECRET: 'test-refresh-secret-1234567890123456',
      JWT_ACCESS_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '7d',
    });

    authService = new AuthService(
      prismaMock as unknown as PrismaService,
      jwtService,
      configService,
    );
  });

  it('registers a new user, hashes password, and issues JWT tokens', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue({
      id: 'user-1',
      email: 'alex@example.com',
      passwordHash: 'hashed',
      fullName: 'Alex Morgan',
      isDemo: false,
      onboardingCompleted: false,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });

    const result = await authService.register({
      email: 'Alex@example.com',
      password: 'Password123',
      fullName: 'Alex Morgan',
    });

    expect(result.user.email).toBe('alex@example.com');
    expect(result.tokens.accessToken).toBeDefined();
    expect(result.tokens.refreshToken).toBeDefined();
    expect(prismaMock.refreshToken.create).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when email already exists', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'existing' });
    await expect(
      authService.register({
        email: 'alex@example.com',
        password: 'Password123',
        fullName: 'Alex',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('authenticates valid credentials and rejects wrong password', async () => {
    const hash = await bcrypt.hash('Password123', 10);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'alex@example.com',
      passwordHash: hash,
      fullName: 'Alex Morgan',
      isDemo: false,
      onboardingCompleted: true,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });

    const ok = await authService.login({
      email: 'alex@example.com',
      password: 'Password123',
    });
    expect(ok.user.id).toBe('user-1');

    await expect(
      authService.login({
        email: 'alex@example.com',
        password: 'WrongPassword1',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
