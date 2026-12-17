# Application configuration, API, keys, Google/Gmail/Sheets/Telegram setup

This document explains which configuration values are needed for the **current Phase 1** code and which are only placeholders for **future phases**.

## 0) Before pushing to GitHub (required NOW)

### 0.1 Verify nothing sensitive is committed
The repository must never contain real secrets or private data. Before push:
```bash
git status --short
```
Check that no `.env`, token, credential JSON, resume PDF, private spreadsheet export, or personal data file is staged. `.gitignore` excludes `.env`, local DBs, build output, and credentials by pattern.

Rule: only `.env.example` (placeholders) should be in git.

### 0.2 Local run/build validation (required NOW)
```bash
pnpm install
pnpm --filter @direction/web typecheck
pnpm --filter @direction/web build
```
Expected: all commands exit 0.

### 0.3 GitHub Pages setting (required after push, once)
After the repository exists on GitHub:
1. Open `https://github.com/boywithdragons/Direction`
2. Go to **Settings → Pages**
3. Under **Build and deployment → Source**, choose **GitHub Actions**
4. Push to `main`; workflow `.github/workflows/deploy-pages.yml` builds and deploys automatically.

Base path note: the deployment workflow sets `VITE_BASE=/Direction/` so the static app resolves assets correctly at `https://boywithdragons.github.io/Direction/`.

## 1) Current Phase 1 application configuration

### 1.1 Frontend environment variables
No environment variables are required for local Phase 1 UI operation.

`.env.example` includes placeholders for **future** integration work only. Do not put real secrets in `VITE_*` variables because Vite embeds them into the public client bundle.

Safe local config:
```bash
VITE_APP_NAME=DIRECTION
VITE_MODE=local
```

### 1.2 API
`apps/api` is a scaffold. There is no deployed API, no authenticated endpoint, and no private backend.

Current file: `apps/api/src/index.ts` exposes a health object only when run directly. It is not used by the web app.

No API key is needed for Phase 1.

### 1.3 Keys/secrets
No keys are required for Phase 1. Do not create or commit real keys for integrations that are not implemented.

Do **not** put these into the GitHub repo:
- Google OAuth client secret
- Gmail refresh token
- Telegram bot token
- LLM provider keys (OpenAI/etc.)
- personal resume files or application history

## 2) Future configuration (do after the corresponding feature is implemented)

The entries below are in `.env.example` so setup is documented, but the current code does not consume them yet.

### 2.1 Google OAuth / Google Sheets / Gmail
Needed when Google integrations are implemented (planned Phase 5/6).

Before configuring, you must first implement:
- backend OAuth callback route
- server-side encrypted token storage
- consent scopes (minimum necessary)
- Sheets row idempotency/conflict handling

Google Cloud Console steps (future):
1. Create/select a Google Cloud project.
2. Enable **Google Sheets API** and **Gmail API**.
3. Configure OAuth consent screen (test users for development).
4. Create OAuth client credentials:
   - type: **Web application**
   - authorized redirect URI: `https://<your-api-domain>/api/auth/google/callback` (hosted) or `http://localhost:8787/api/auth/google/callback` (local)
5. Store values server-side only:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI`
6. Do **not** share the spreadsheet publicly. Create it as the authorized user's private sheet; the app can create it after successful authorization.
7. Keep lists of columns from README. Formula-injection protection must be implemented before syncing user-controlled text.

### 2.2 Telegram Bot API
Needed when Telegram notifications are implemented (planned Phase 5).

Future steps:
1. Create bot with BotFather; obtain bot token.
2. Store `TELEGRAM_BOT_TOKEN` only in secure backend secret storage (GitHub Actions secrets / Cloudflare Worker secrets / local secret manager). Never in git, never in frontend.
3. Set `TELEGRAM_ALLOWED_CHAT_ID` to the verified user/chat allowed to receive private notifications.
4. Configure webhook or polling only in backend code after secure validation is implemented.
5. `TELEGRAM_WEBHOOK_SECRET` must be set if webhook mode is used.
6. Use one-time, short-lived approval intents; a Telegram click alone must not approve an application.

### 2.3 Local LLM (Ollama)
Needed only when AI provider adapters are implemented (planned Phase 3+).

Steps (future/local):
1. Install Ollama locally.
2. Pull a compatible model.
3. Set `OLLAMA_BASE_URL=http://localhost:11434` in local config.
4. Keep inference local by default. No hosted AI keys are needed.

### 2.4 Hosted LLM providers
Optional and future only. If implemented:
- Store `OPENAI_API_KEY` (or equivalent) in secure server-side secrets, not frontend.
- Provide user setting to disable paid APIs and prefer local inference.
- Track usage/cost/latency in the AI cost dashboard (planned additive enhancement).

## 3) Timing checklist: before push vs after push

### Before push (do now)
- [x] Confirm no secrets/private files are present
- [x] Confirm `.gitignore` excludes `.env`, `*.db`, build output
- [x] Run typecheck/build successfully
- [x] Keep Phase 1 status truthful (no fake integration claims)
- [x] Add deploy workflow (already added)
- [x] Set Pages base path handling (`VITE_BASE=/Direction/` in workflow)

### After push (do once)
- [ ] GitHub repo Settings → Pages → Source = GitHub Actions
- [ ] Confirm `main` branch workflow completes successfully
- [ ] Open deployed URL and verify UI/assets load at `https://boywithdragons.github.io/Direction/`

### After future implementation (not now)
- [ ] Google Cloud OAuth credentials, Sheets API, Gmail API
- [ ] Telegram bot token + allowed chat ID + webhook secret
- [ ] LLM provider keys only if choosing paid hosted inference
- [ ] Backend secret storage configured
- [ ] Integration tests with mocks/test accounts before enabling real operations

## 4) Deployment scope truth

Current deployment is frontend-only static hosting. The deployed GitHub Pages site uses local sample data and browser-local UI state. It does not provide authenticated private backend operations, live job discovery, Sheets sync, Gmail access, Telegram alerts, or application submission.
