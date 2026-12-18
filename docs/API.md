# Nemo REST API Reference

Base URL: `http://localhost:3001/api/v1`  
Interactive OpenAPI / Swagger UI: `http://localhost:3001/api/docs`

All responses use a consistent JSON envelope:
- Success: `{ "success": true, "data": ... }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`

All endpoints except `/health`, `/auth/register`, `/auth/login`, and `/auth/refresh` require `Authorization: Bearer <accessToken>`. Every authenticated query is scoped strictly to `req.user.id`.

## Endpoints

### Health & Auth
- `GET /health` — Verifies API & PostgreSQL connectivity.
- `POST /auth/register` — Creates user, empty `FinancialProfile`, `OnboardingProgress`, and `NotificationPreference`; returns `{ user, tokens }`.
- `POST /auth/login` — Authenticates email/password; returns `{ user, tokens }`.
- `POST /auth/refresh` — Rotates a valid refresh token and returns new `{ user, tokens }`.
- `POST /auth/logout` — Revokes refresh token(s).
- `GET /auth/me` — Returns current `UserSummary`.
- `DELETE /users/me` — Permanently deletes user and all cascaded financial records.

### Profile & Onboarding
- `GET /profile` / `PATCH /profile` — Read or update personal & financial baseline profile.
- `GET /onboarding` / `PUT /onboarding` — Load or save partial multi-step onboarding progress.
- `POST /onboarding/complete` — Finalizes onboarding, updates `FinancialProfile`, initializes baseline monthly budgets if empty.

### Transactions, Income & Expenses
- `GET /transactions` — Filterable by `type`, `category`, `startDate`, `endDate`, `search`.
- `DELETE /transactions/:id` — Deletes a user-owned transaction.
- `GET /income` / `POST /income` / `PATCH /income/:id` / `DELETE /income/:id`
- `GET /expenses` / `POST /expenses` / `PATCH /expenses/:id` / `DELETE /expenses/:id`

### PDF Statement Processing
- `POST /statements/upload` — `multipart/form-data` (`file` <= 10 MB, validated `%PDF-` magic bytes). Extracts text via `pdf-parse`, parses dates/descriptions/amounts/credits/debits, categorizes, and returns `REVIEW_PENDING` items or honest `FAILED` message for scanned/image-only PDFs.
- `GET /statements` / `GET /statements/:id`
- `POST /statements/:id/confirm` — Saves user-reviewed/edited transactions into PostgreSQL with `source = STATEMENT_PDF`.

### Budgets, Savings Goals & Dashboard
- `GET /budgets` / `POST /budgets` / `PATCH /budgets/:id` / `DELETE /budgets/:id` — Deterministic monthly budget utilization from recorded expenses.
- `GET /savings` / `POST /savings` / `PATCH /savings/:id` / `POST /savings/:id/contribute` / `DELETE /savings/:id` — Tracks goals and 50%/75%/100% milestones.
- `GET /dashboard?month=&year=` — Returns deterministic totals, 6-month series, expense category breakdown, budgets, savings goals, recent transactions, and insights.

### Nemo AI & Conversations
- `GET /nemo-ai/status` — Returns active AI provider (`demo` | `openai` | `gemini`).
- `POST /nemo-ai/chat` — Retrieves user financial context from PostgreSQL, computes verified metrics, and responds with `nemoState` and `isDemoFallback`.
- `GET /conversations` / `POST /conversations` / `GET /conversations/:id/messages` / `DELETE /conversations/:id`

### Notifications
- `GET /notifications/preferences` / `PATCH /notifications/preferences`
- `GET /notifications/logs` / `POST /notifications/read-all`
