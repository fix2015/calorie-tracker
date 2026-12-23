# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Calorize** (calories.probooking.app): AI calorie tracker with a social feed. `backend/` is an Express API, `frontend/` is a React SPA that also ships as Capacitor iOS/Android apps. There is no root package.json; run npm inside each app.

## Commands

```bash
docker-compose up                                           # postgres 5432, backend 3001, frontend 5173
docker-compose -f docker-compose.services-local.yml up      # optional microservices, 3021-3024 + postgres 5433

# backend/ (cp .env.example .env first)
npx prisma migrate dev                                      # apply/create migrations
npm run db:seed                                             # demo@example.com / demo1234
npm run dev                                                 # node --watch, port 3001
NODE_ENV=test npm test                                      # all tests
NODE_ENV=test node --test src/tests/billing.test.js         # one file
NODE_ENV=test node --test --test-name-pattern="paywall" src/tests/ai-quota.test.js   # one test

# frontend/
npm run dev                                                 # port 5173
npm run lint
npm run build
npm run cap:ios                                             # build:cap + sync + open Xcode (cap:android likewise)
```

- Tests use Node's built-in runner and need a **real migrated Postgres** at `DATABASE_URL`; most create and delete rows in it. `NODE_ENV=test` stops `src/index.js` from listening on its port, so tests can mount the app on a random one.
- CI runs only the backend tests. Lint and the frontend build are not checked before images are built, so run them locally.

## Deployment

A push to `main` **deploys to production**: `ci.yml` (tests, then images to GHCR), then `deploy.yml` (SSH to EC2, compose project `caltrack`, plus `caltrack-svc` for the microservices). The backend container runs `prisma migrate deploy` on start. Host ports: backend 3010, frontend 3011.

Each deploy overwrites the server's `infra/.env` and `infra/backend.env` from the base64 GitHub secrets `INFRA_ENV` / `BACKEND_ENV`, so a production env change made only on the server is lost. `infra/enable-paywall.sh` shows how to update the secret.

App Store / Play Store releases are driven from `../release/` (see `../CLAUDE.md`).

## Backend (CommonJS, Express, Prisma)

Routes in `src/routes/` hold the business logic and are mounted in `src/index.js`. Zod schemas are in `src/utils/validation.js`; `errorHandler` turns a ZodError into a 400 and sends 5xx errors to the owner's Telegram (`services/telegram.js`).

- **`/api/reports` has two routers:** `contentReports.js` (POST `/`, user moderation reports) and `reports.js` (nutrition reports).
- **Admin** uses HTTP Basic auth from `ADMIN_USER` / `ADMIN_PASS`, not JWT, and stays locked when `ADMIN_PASS` is unset.

### Microservices own the social data
`src/services/microservices.js` calls the `service-*` repos (siblings of this one) when their `SERVICE_*_URL` is set. `serviceCall` returns `null` when a service is unset or failing, and callers degrade differently:
- **Social** (likes, comments, follows, blocks, saves): falls back to the local Prisma tables. With the service configured, those tables are not updated, so do not query them directly in new code; go through `ms.*`.
- **Notifications, messages, stories:** no local fallback. Reads return empty lists, and starting a conversation or uploading a story returns 503. The Prisma `Notification`, `Conversation` and `Message` models are leftovers from before the split.

The services store only IDs. Routes add user details from the local `User` table.

### AI calls and Pro subscription
- `src/services/vision.js`: gpt-4o for photos, whisper-1 + gpt-4o-mini for voice. `reports.js` calls gpt-4o-mini for suggestions. Responses follow the `X-Language` header.
- Two limits apply: an in-memory burst limiter (20/hr) and daily caps in `src/utils/aiQuota.js` (`ai_usage` table, per UTC day), sized so a user never costs more in OpenAI fees than a subscription pays. For new paid AI calls: `reserve` before the call, `release` if it fails on our side. Over the cap → 429 with `limit_reached: true, kind, limit, used, resetsAt`, which the frontend turns into the paywall.
- Voice is charged by Whisper's measured duration, not the app's.
- Meal ideas (`POST /reports/meal-ideas`) are Pro-only and share the `analyses` cap, so they don't raise the worst-case cost per user.
- Everyone gets Pro limits until `AI_PAYWALL_ENABLED=true`.
- Photo scans use `detail: 'low'` (`AI_SCAN_IMAGE_DETAIL`) and log an `ai_scan_cost` JSON line. `node scripts/scan-cost-eval.js <photos…>` compares cost and accuracy across detail levels.
- `POST /meals/photo` can return 200 with `needs_weight` instead of a meal when the user's weight is missing or over 7 days old.
- **RevenueCat is the source of truth for Pro.** The app buys with our user id as `app_user_id`; `/billing/sync` and the webhook both re-read the subscriber from RevenueCat and store the expiry in `users.pro_until`. Never trust the webhook body or the SDK for the expiry.

### Rules that span files
- Every meal create/update/delete must call `refreshDailyStat` (`utils/dailyStats.js`), which maintains the `DailyStat` totals.
- Public meal and comment queries must go through `utils/moderation.js` (`withVisibleMeals`, `filterVisibleComments`): content with 3+ open reports is hidden. For a single meal use `canViewMeal` in `routes/public.js`, which also covers private and followers-only meals.
- The microservices trust any ID they are given. Check ownership or membership in the route first (`requireConversation`, `requireOwnStory`).
- The calorie formula exists twice: `backend/src/utils/calories.js` and `frontend/src/services/plan.js` (sign-up calculator). `plan-and-pro.test.js` fails if they differ.
- New profiles are private (`isPublic: false`), but meals default to `isPublic: true`: turning a profile public shows its earlier meals too. Owners can open their own private profile at `/u/:username`; everyone else gets 404.
- Refresh tokens last `REFRESH_TOKEN_DAYS` (`utils/jwt.js`) and are replaced on every refresh. Password reset (`/auth/forgot-password`, `/auth/reset-password`) needs `RESEND_API_KEY` and `EMAIL_FROM`, otherwise it answers 503; the token travels after `#` in the link to stay out of logs.
- Errors without a `status` reach the client as a generic message; set `err.status` to show your own.
- `isDemo` users are labelled sample accounts (`scripts/seedDemo.js`). They cannot be followed or messaged; include `isDemo` in user selects so the UI can badge them.
- `TERMS_VERSION` is duplicated in `backend/src/utils/terms.js` and `frontend/src/services/terms.js`. Bump both; users must then accept again.
- Uploads: multer to disk → `uploadImage` in `services/s3.js`, which returns an S3 URL, or `null` when S3 is not configured (use `/uploads/<file>` then). It deletes the local file after an S3 upload, so run AI analysis first.

## Frontend (React 19, Vite, plain CSS)

- **API:** everything goes through `src/services/api.js` (JWT refresh on 401, shared by parallel requests because refresh tokens are single-use; errors carry `status` and `data`). `VITE_API_URL` defaults to `http://localhost:3001/api`.
- **Global UI** is mounted once in `App.jsx` and triggered through small event buses: `openPaywall(reason)` from `services/paywall.js`, toasts from `services/toast.js`.
- **Post-login gates** (onboarding, finish profile, terms) are rendered by `ProtectedLayout`. Signed-out users see `LandingPage` at `/` and are sent to `/login` from other protected routes.
- **Search pages:** `npm run build` also runs `scripts/prerender.mjs`, which writes an HTML file per public page and language (landing, calorie calculator, terms, privacy), `app.html` (the not-indexed shell for signed-in routes) and `sitemap.xml`. URLs are in `services/locales.js`, titles and descriptions in `services/seo.js` and the `seo.*` strings. Prerendered pages must not read browser globals while rendering, and are loaded with `lazyPage` so no spinner replaces their HTML.
- **New routes:** an app-only route in `App.jsx` must also be added to the route list in `nginx.prod.conf`, otherwise opening it directly returns 404.
- **Sign-up funnel:** landing calculator → `savePlan` (sessionStorage) → `/register` (account step only) or Apple/Google → `FinishProfile` prefilled from the plan → onboarding → `/scan`. Steps are counted by `services/funnel.js`; totals are on the admin overview.
- **i18n:** `t('section.key', arg0)` with `{0}` placeholders. Add every new string to all six files in `src/i18n/locales/` (en, uk, es, fr, de, pl); missing keys fall back to English. A new language also needs `i18n/translations.js`, `i18n/index.jsx` and the backend's `utils/languageName.js`.
- **Offline:** `withCache` (`offlineCache.js`) replays the last API response from localStorage on network errors, `scanQueue.js` queues photo scans in IndexedDB, and `src/sw.js` caches the app shell. `sw.js` is a template: `vite.config.js` replaces its constants by exact string match. It is not registered in Capacitor or on localhost.
- **Styling:** `src/styles/theme.css`, plus `landing.css` for the landing page and plan controls. Use `--color-primary-strong` behind white text; `--color-primary` is too light for it.

### Capacitor
- App ID `app.probooking.calorize`. `build:cap` uses `.env.capacitor`, which points at the **production API**.
- `ios/social-login.generated.xcconfig` is generated by `scripts/native-social-config.mjs`; do not edit or commit it.
- Purchases work only in the native apps. For paywall UI work on the web, run the dev server with `VITE_STORE_MOCK=1`.
- The App Review walkthrough video is an XCUITest in `ios/App/AppUITests/` (skill `record-review-video`).
