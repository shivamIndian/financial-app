import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as fs from 'fs';
import * as path from 'path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ApiResponseInterceptor } from '../src/common/interceptors/response.interceptor';

describe('Nemo End-to-End API Journey (PostgreSQL)', () => {
  let app: INestApplication;
  let userAToken = '';
  let userARefresh = '';
  let userBToken = '';
  let createdExpenseId = '';
  let createdConvoId = '';

  const emailA = `e2e_a_${Date.now()}@nemo.test`;
  const emailB = `e2e_b_${Date.now()}@nemo.test`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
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
  });

  afterAll(async () => {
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
  });

  it('1. Health check connects to PostgreSQL', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
  });

  it('2. Registers users A and B, logs in, and rotates refresh token', async () => {
    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailA, password: 'Password123', fullName: 'E2E User A' })
      .expect(201);

    userAToken = regA.body.data.tokens.accessToken;
    userARefresh = regA.body.data.tokens.refreshToken;
    expect(regA.body.data.user.email).toBe(emailA.toLowerCase());

    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailB, password: 'Password123', fullName: 'E2E User B' })
      .expect(201);
    userBToken = regB.body.data.tokens.accessToken;

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: userARefresh })
      .expect(200);
    userAToken = refreshed.body.data.tokens.accessToken;

    const me = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(me.body.data.fullName).toBe('E2E User A');
  });

  it('3. Saves, resumes, and completes financial onboarding', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/onboarding')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        currentStep: 2,
        payload: { personal: { fullName: 'E2E User A', ageRange: '25-34', employmentStatus: 'EMPLOYED_FULL_TIME', currency: 'USD' } },
      })
      .expect(200);

    const complete = await request(app.getHttpServer())
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        personal: { fullName: 'E2E User A', ageRange: '25-34', employmentStatus: 'EMPLOYED_FULL_TIME', currency: 'USD' },
        income: { monthlyIncome: 5000, incomeSources: ['Salary'], payFrequency: 'MONTHLY', additionalIncome: 0 },
        expenses: { rent: 1500, groceries: 400, transportation: 100, utilities: 120, shopping: 150, entertainment: 80, subscriptions: 30, healthcare: 50, other: 50 },
        commitments: { currentSavings: 8000, existingDebt: 1000, monthlyDebtRepayments: 100 },
        goals: ['EMERGENCY_FUND'],
        challenges: ['OVERSPENDING'],
      })
      .expect(201);

    expect(complete.body.data.completed).toBe(true);
    expect(complete.body.data.estimatedMonthlyIncome).toBe(5000);
  });

  it('4. Creates income/expenses and enforces strict cross-user data isolation', async () => {
    const today = new Date().toISOString().slice(0, 10);

    await request(app.getHttpServer())
      .post('/api/v1/income')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ category: 'SALARY', source: 'Acme Payroll', amount: 5200, frequency: 'MONTHLY', date: today })
      .expect(201);

    const exp = await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ category: 'GROCERIES', description: 'Whole Foods', amount: 185.5, date: today })
      .expect(201);
    createdExpenseId = exp.body.data.id;

    // User B must NOT see or delete User A's expense
    const userBList = await request(app.getHttpServer())
      .get('/api/v1/transactions')
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(200);
    expect(userBList.body.data).toHaveLength(0);

    await request(app.getHttpServer())
      .delete(`/api/v1/expenses/${createdExpenseId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);
  });

  it('5. Processes valid text PDF statement & rejects blank/scanned PDFs honestly', async () => {
    const validPdf = fs.readFileSync(path.join(__dirname, 'fixtures/sample-statement.pdf'));

    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/statements/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('file', validPdf, 'statement.pdf')
      .expect(201);

    if (uploadRes.body.data.status !== 'REVIEW_PENDING') {
      console.error('UPLOAD RESP:', uploadRes.body.data);
    }
    expect(uploadRes.body.data.status).toBe('REVIEW_PENDING');
    expect(uploadRes.body.data.extractedCount).toBe(2);

    const confirmRes = await request(app.getHttpServer())
      .post(`/api/v1/statements/${uploadRes.body.data.statementId}/confirm`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ transactions: uploadRes.body.data.transactions })
      .expect(201);
    expect(confirmRes.body.data.savedCount).toBe(2);

    // Blank/image-like PDF should return FAILED without inventing rows
    const blankPdf = fs.readFileSync(path.join(__dirname, 'fixtures/blank.pdf'));
    const failRes = await request(app.getHttpServer())
      .post('/api/v1/statements/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('file', blankPdf, 'scanned.pdf')
      .expect(201);
    expect(failRes.body.data.status).toBe('FAILED');
    expect(failRes.body.data.transactions).toHaveLength(0);
  });

  it('6. Computes deterministic dashboard, savings milestones, and Nemo AI contextual replies', async () => {
    const dash = await request(app.getHttpServer())
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);

    expect(dash.body.data.totals.recordedIncome).toBe(8200);
    expect(dash.body.data.totals.recordedExpenses).toBe(205.49);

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
    expect(contrib.body.data.milestoneReached).toBe(100);

    const chat1 = await request(app.getHttpServer())
      .post('/api/v1/nemo-ai/chat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ message: 'How much money have I spent this month?' })
      .expect(201);
    createdConvoId = chat1.body.data.conversationId;
    expect(chat1.body.data.assistantMessage.content).toContain('$205.49');

    const chat2 = await request(app.getHttpServer())
      .post('/api/v1/nemo-ai/chat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ conversationId: createdConvoId, message: 'What about subscriptions?' })
      .expect(201);
    expect(chat2.body.data.assistantMessage.content).toContain('$19.99');
  });
});
