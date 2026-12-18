# NEMO — Your AI Financial Companion

> **"Your Money. Your Goals. Your Nemo."**

Nemo is an end-to-end personal finance mobile application and AI companion built with React Native (Expo SDK 58), NestJS, PostgreSQL + Prisma, deterministic financial analytics, PDF bank statement extraction, and a multi-state animated Nemo mascot.

---

## Project Structure

```text
d:\financial-app\
├── apps/
│   ├── backend/          # NestJS + Prisma + PostgreSQL REST API
│   └── mobile/           # React Native + Expo Router mobile app
├── packages/
│   └── shared/           # Shared TypeScript contracts, Zod schemas & constants
├── docs/
│   ├── API.md            # REST API documentation
│   ├── APK_BUILD.md      # Expo EAS Android APK & Push Notification setup
│   └── ARCHITECTURE.md   # System design, security & AI grounding details
├── .env.example          # Environment template
├── docker-compose.yml    # Optional PostgreSQL container
└── package.json          # Monorepo workspace root
```

---

## Prerequisites

- **Node.js**: v22+ (verified on v26.13.0)
- **PostgreSQL**: v16+ / v18 (local service or Docker via `docker-compose.yml`)
- **Expo Go** or Android Emulator / iOS Simulator for mobile testing

---

## Quick Start

### 1. Database & Environment Setup

Copy `.env.example` values into `apps/backend/.env` and `apps/mobile/.env`.

If using Docker PostgreSQL:
```bash
docker compose up -d
```

If using local PostgreSQL, ensure a `nemo_db` database exists and matches `DATABASE_URL` in `apps/backend/.env`.

### 2. Install Dependencies & Build Shared Package

```bash
npm install
npm run build:shared
```

### 3. Generate Prisma Client, Migrate & Seed Demo Account

```bash
cd apps/backend
npx prisma generate
npx prisma migrate dev
npx ts-node prisma/seed.ts
```

Seeded demo credentials (strictly flagged `isDemo: true` in the database):
- **Email**: `demo@nemo.app`
- **Password**: `DemoNemo123`

### 4. Run Backend API

```bash
npm run dev:backend
```
- API Base URL: `http://localhost:3001/api/v1`
- Interactive Swagger Docs: `http://localhost:3001/api/docs`

### 5. Run Mobile Application

```bash
cd apps/mobile
npx expo start
```
Press `a` for Android emulator, `w` for Web, or scan the QR code with Expo Go.
Note: On an Android Emulator, `EXPO_PUBLIC_API_URL` automatically resolves `http://10.0.2.2:3001/api/v1` unless overridden in `apps/mobile/.env`.

---

## AI Provider Modes

Nemo supports configurable LLM providers via `apps/backend/.env`:
- `AI_PROVIDER=demo` *(default)*: Deterministic demo assistant powered directly by verified PostgreSQL calculations. Responses are clearly labeled as demo fallback.
- `AI_PROVIDER=openai`: Set `OPENAI_API_KEY` and `OPENAI_MODEL` (e.g. `gpt-4o-mini`).
- `AI_PROVIDER=gemini`: Set `GEMINI_API_KEY` and `GEMINI_MODEL` (e.g. `gemini-2.5-flash`).

All financial numbers are computed deterministically by backend services (`DashboardService`, `BudgetsService`, `SavingsService`, `InsightsService`) before calling any LLM.

---

## Testing

```bash
# Backend unit tests
npm run test:backend

# Backend full PostgreSQL end-to-end integration tests
npm --workspace=@nemo/backend run test:e2e

# Mobile TypeScript check
npm --workspace=@nemo/mobile run typecheck
```

---

## End-to-End Demo Flow

1. Launch the app -> **Animated Splash Screen** -> **Introduction**.
2. Register a new account or tap **Fill Seeded Demo Account** on Login.
3. Walk through the **6-Step Financial Onboarding** (with optional **Voice Assist** TTS & input, back navigation, and resume support).
4. Upload a text-based bank statement PDF in **Statement Upload** -> review/correct extracted transactions -> confirm to PostgreSQL (or test an image-only PDF to see honest error handling).
5. Explore the **Dashboard** (recorded vs estimated badges, Income vs Expense bar chart, Expense category donut chart, insights, budgets, savings goals).
6. Add/Edit/Delete **Income & Expenses** in the **Ledger** tab, manage **Budgets & Savings Goals** in the **Plan** tab (including milestone celebrations), and chat with **Nemo AI** in the **Nemo AI** tab with persistent conversation history.
