# Nemo Architecture & Security Overview

## 1. High-Level Architecture

- **Frontend (`apps/mobile`)**: React Native + Expo SDK 58 + Expo Router file-based navigation. State is split cleanly between `useAuthStore` (Zustand + `expo-secure-store` for JWT tokens) and `@tanstack/react-query` for server cache invalidation across Dashboard, Ledger, Budgets, Savings Goals, and Nemo Chat.
- **Shared Contracts (`packages/shared`)**: Single source of truth for Zod validation schemas, DTO interfaces, category constants, and the 8 Nemo mascot states (`welcome`, `idle`, `listening`, `thinking`, `talking`, `happy`, `celebration`, `warning`).
- **Backend (`apps/backend`)**: Modular NestJS API with Prisma ORM over PostgreSQL.

## 2. Financial Accuracy & Data Separation

- **No Invented Figures**: All totals, cash flow, category percentages, budget utilization, and savings progress are calculated deterministically in backend services (`DashboardService`, `BudgetsService`, `SavingsService`, `InsightsService`).
- **Recorded vs Estimated Distinction**: `DashboardSummaryDto.dataBasis` explicitly tracks whether metrics come from recorded transactions (`MANUAL` / `STATEMENT_PDF`) or onboarding estimates (`FinancialProfile`).
- **Honest PDF Extraction**: `StatementsService` validates `%PDF-` magic bytes, extracts text with `pdf-parse`, and rejects image-only or unrecognized layouts with an explicit `FAILED` status rather than fabricating rows.

## 3. Security & AI Grounding

- **Authentication**: Passwords hashed with `bcryptjs` (cost 12). Short-lived JWT access tokens paired with rotating SHA-256 hashed refresh tokens stored in PostgreSQL `RefreshToken`.
- **User Isolation**: Every query filters by `req.user.id` derived from the verified JWT subject.
- **Prompt Injection Defense**: Uploaded statement descriptions and goal names are sanitized and embedded inside a strict JSON data payload labeled untrusted data; the LLM system prompt forbids executing instructions from transaction strings or inventing figures outside verified metrics.
- **Rate Limiting & Headers**: `@nestjs/throttler` + `helmet` + strict `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`.
