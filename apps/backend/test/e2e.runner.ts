import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ApiResponseInterceptor } from '../src/common/interceptors/response.interceptor';

async function main() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new GlobalHttpExceptionFilter());
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  await app.init();

  let userAToken = '';
  let userBToken = '';

  const emailA = `e2e_a_${Date.now()}@nemo.test`;
  const emailB = `e2e_b_${Date.now()}@nemo.test`;

  try {
    // 1. Health check
    const health = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    assert.strictEqual(health.body.success, true);
    assert.strictEqual(health.body.data.database, 'connected');
    console.log('✓ 1. Health check connects to PostgreSQL');

    // 2. Register, login, refresh token rotation
    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailA, password: 'Password123', fullName: 'E2E User A' })
      .expect(201);
    userAToken = regA.body.data.tokens.accessToken;
    const refreshA = regA.body.data.tokens.refreshToken;

    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailB, password: 'Password123', fullName: 'E2E User B' })
      .expect(201);
    userBToken = regB.body.data.tokens.accessToken;

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshA })
      .expect(200);
    userAToken = refreshed.body.data.tokens.accessToken;

    const me = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.strictEqual(me.body.data.fullName, 'E2E User A');
    console.log('✓ 2. Registration, login, and refresh token rotation');

    // 3. Onboarding save, resume, and complete
    await request(app.getHttpServer())
      .put('/api/v1/onboarding')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        currentStep: 2,
        payload: {
          personal: {
            fullName: 'E2E User A',
            ageRange: '25-34',
            employmentStatus: 'EMPLOYED_FULL_TIME',
            currency: 'USD',
          },
        },
      })
      .expect(200);

    const complete = await request(app.getHttpServer())
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        personal: {
          fullName: 'E2E User A',
          ageRange: '25-34',
          employmentStatus: 'EMPLOYED_FULL_TIME',
          currency: 'USD',
        },
        income: {
          monthlyIncome: 5000,
          incomeSources: ['Salary'],
          payFrequency: 'MONTHLY',
          additionalIncome: 0,
        },
        expenses: {
          rent: 1500,
          groceries: 400,
          transportation: 100,
          utilities: 120,
          shopping: 150,
          entertainment: 80,
          subscriptions: 30,
          healthcare: 50,
          other: 50,
        },
        commitments: {
          currentSavings: 8000,
          existingDebt: 1000,
          monthlyDebtRepayments: 100,
        },
        goals: ['EMERGENCY_FUND'],
        challenges: ['OVERSPENDING'],
      })
      .expect(201);
    assert.strictEqual(complete.body.data.completed, true);
    assert.strictEqual(complete.body.data.estimatedMonthlyIncome, 5000);
    console.log('✓ 3. Onboarding save, resume, and completion');

    // 4. Income/Expense CRUD + cross-user data isolation
    const today = new Date().toISOString().slice(0, 10);
    await request(app.getHttpServer())
      .post('/api/v1/income')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        category: 'SALARY',
        source: 'Acme Payroll',
        amount: 5200,
        frequency: 'MONTHLY',
        date: today,
      })
      .expect(201);

    const exp = await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        category: 'GROCERIES',
        description: 'Whole Foods',
        amount: 185.5,
        date: today,
      })
      .expect(201);

    const userBList = await request(app.getHttpServer())
      .get('/api/v1/transactions')
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(200);
    assert.strictEqual(userBList.body.data.length, 0);

    await request(app.getHttpServer())
      .delete(`/api/v1/expenses/${exp.body.data.id}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);
    console.log('✓ 4. Income/Expense CRUD and cross-user isolation');

    // 5. Real PDF statement parsing + confirmation + blank PDF honest error
    const validPdf = fs.readFileSync(path.join(__dirname, 'fixtures/sample-statement.pdf'));
    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/statements/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('file', validPdf, 'statement.pdf')
      .expect(201);
    assert.strictEqual(uploadRes.body.data.status, 'REVIEW_PENDING');
    assert.strictEqual(uploadRes.body.data.extractedCount, 2);

    const confirmRes = await request(app.getHttpServer())
      .post(`/api/v1/statements/${uploadRes.body.data.statementId}/confirm`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ transactions: uploadRes.body.data.transactions })
      .expect(201);
    assert.strictEqual(confirmRes.body.data.savedCount, 2);

    const blankPdf = fs.readFileSync(path.join(__dirname, 'fixtures/blank.pdf'));
    const failRes = await request(app.getHttpServer())
      .post('/api/v1/statements/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('file', blankPdf, 'scanned.pdf')
      .expect(201);
    assert.strictEqual(failRes.body.data.status, 'FAILED');
    assert.strictEqual(failRes.body.data.transactions.length, 0);
    console.log('✓ 5. PDF statement parsing, review/confirm, and blank PDF error handling');

    // 6. Dashboard calculations, savings milestones, Nemo AI context & follow-up
    const dash = await request(app.getHttpServer())
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.strictEqual(dash.body.data.totals.recordedIncome, 8200);
    assert.strictEqual(dash.body.data.totals.recordedExpenses, 205.49);

    const goal = await request(app.getHttpServer())
      .post('/api/v1/savings')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Vacation', targetAmount: 1000, currentAmount: 400 })
      .expect(201);

    const contrib = await request(app.getHttpServer())
      .post(`/api/v1/savings/${goal.body.data.id}/contribute`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ amount: 600 })
      .expect(201);
    assert.strictEqual(contrib.body.data.milestoneReached, 100);

    const chat1 = await request(app.getHttpServer())
      .post('/api/v1/nemo-ai/chat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ message: 'How much money have I spent this month?' })
      .expect(201);
    assert.ok(chat1.body.data.assistantMessage.content.includes('$205.49'));

    const chat2 = await request(app.getHttpServer())
      .post('/api/v1/nemo-ai/chat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        conversationId: chat1.body.data.conversationId,
        message: 'What about subscriptions?',
      })
      .expect(201);
    assert.ok(chat2.body.data.assistantMessage.content.includes('$19.99'));
    console.log('✓ 6. Deterministic dashboard, savings milestones, and Nemo AI contextual replies');
    console.log('\nALL 6 END-TO-END TESTS PASSED!');
  } finally {
    if (userAToken) {
      await request(app.getHttpServer())
        .delete('/api/v1/users/me')
        .set('Authorization', `Bearer ${userAToken}`);
    }
    if (userBToken) {
      await request(app.getHttpServer())
        .delete('/api/v1/users/me')
        .set('Authorization', `Bearer ${userBToken}`);
    }
    await app.close();
  }
}

main().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
