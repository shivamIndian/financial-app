import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { BudgetsModule } from './budgets/budgets.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { ConversationsModule } from './conversations/conversations.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ExpensesModule } from './expenses/expenses.module';
import { HealthModule } from './health/health.module';
import { IncomeModule } from './income/income.module';
import { NemoAiModule } from './nemo-ai/nemo-ai.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfileModule } from './profile/profile.module';
import { SavingsModule } from './savings/savings.module';
import { StatementsModule } from './statements/statements.module';
import { StorageModule } from './storage/storage.module';
import { TransactionsModule } from './transactions/transactions.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: Number(config.get('THROTTLE_TTL_MS', 60000)),
          limit: Number(config.get('THROTTLE_LIMIT', 120)),
        },
      ],
    }),
    PrismaModule,
    StorageModule,
    HealthModule,
    UsersModule,
    AuthModule,
    ProfileModule,
    OnboardingModule,
    TransactionsModule,
    IncomeModule,
    ExpensesModule,
    StatementsModule,
    BudgetsModule,
    SavingsModule,
    DashboardModule,
    ConversationsModule,
    NemoAiModule,
    NotificationsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
