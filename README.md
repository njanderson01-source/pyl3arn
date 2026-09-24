# Python for AI Tutor

A web app that teaches Python from zero to "I can build small Python tools for AI work". Learners
run **real Python** (CPython compiled to WebAssembly with Pyodide) in their browser. Progress, mastery,
code, projects and review are saved **on the server**. The app is built mobile-first, for an Android
phone, and also works on tablet and desktop.

Learning loop: **learn → predict → run → inspect → modify → break → debug → explain → apply → build**.

## Quick start (local)

Requirements: Node **22.5+** (the app uses the built-in `node:sqlite`, so there are no native builds).

```bash
npm install            # postinstall copies Pyodide into public/pyodide/<version>
npm run dev            # http://localhost:3000  (SQLite at ./data/pytutor.db, created and migrated automatically)
# production mode:
npm run build && npm start
```

Nothing else is required. The AI tutor shows an honest "unavailable" state until it has AI Gateway
credentials (see [AI Tutor](#ai-tutor)). Every other feature works offline from a local database.

## Tests

```bash
npm run typecheck
npm test                         # Vitest: unit + integration (API routes against a fresh SQLite DB, Postgres via PGlite)
CONTENT_STRICT=1 npm run test:content   # runs every lesson/project solution AND starter through real Pyodide
npx playwright install chrome    # once (the config uses channel "chrome")
npm run build && npm run test:e2e       # Playwright on desktop Chrome + Pixel 7 emulation
SCREENSHOTS=1 npx playwright test tests/e2e/screenshots.spec.ts --project=pixel7   # writes ../screenshots/*.png
```

Playwright starts `next start` on port 3200 with a throw-away SQLite DB and a local **stub**
OpenAI-compatible tutor server (`tests/e2e/tutor-stub.mjs`). E2E tests never call a real model.

## Architecture

```
content/                  Curriculum as data (TypeScript): stages, 30 concepts, 25 lessons, 7 projects,
                          review items, drills, diagnostic. Editing it needs no UI changes. schema.ts defines the shape.
src/app/                  Next.js App Router pages + API route handlers (src/app/api/*)
src/components/           UI (CodeLab, CodeEditor, LessonView, ProjectView, TutorPanel, ...). Hand-written CSS in globals.css
src/lib/runner/           Browser-side runner client (spawns/terminates the Pyodide worker)
public/runner-worker.js   Web Worker that runs learner Python. public/py/*.py = test harness
src/lib/server/           Server-only logic
  auth/                   scrypt password hashing, DB-backed sessions, CSRF tokens
  http.ts                 route() wrapper: origin/CSRF checks, zod validation, rate limits, generic errors
  learning.ts             attempts, hints gating, mastery checks, review queue, projects, dashboard
  mastery.ts              pure mastery model (levels 0–5, review intervals)
  public-content.ts       strips solutions/hints/answer keys before content reaches the browser
  tutor/                  provider interface, Vercel AI Gateway provider, limits, context builder
src/lib/db/               Db interface + SQLite (node:sqlite) and Postgres (pg) drivers, versioned migrations
src/proxy.ts              Per-request CSP nonces (page CSP + a much stricter CSP for the runner worker)
```

### Learner model and mastery
Mastery is tracked **per concept**: Not introduced → Introduced → Practiced → Developing → Proficient
→ Mastered. It is computed from demonstrated performance: exercises passed without the solution,
hints used, first-try passes, mastery-check results, project milestones and recent mistakes. Finishing a
lesson is **not** the same as mastering it. Revealing a solution caps credit and schedules a review. A
repeated error type (3 or more) creates a targeted review item with **new** examples. Reviews come back
after 1/3/7/14 days.

## Safe execution (read this)

Learner code is untrusted. It **never runs on the server**. It runs in a dedicated Web Worker in the
learner's own browser:

- **Process isolation / cleanup:** each run happens in a worker. **Stop** or a timeout (10 s run,
  20 s grading) calls `worker.terminate()` and starts a fresh worker. Infinite loops cannot freeze the page.
- **Network:** once Pyodide and the harness have loaded, the worker deletes `fetch`, `XMLHttpRequest`,
  `WebSocket`, `EventSource`, `importScripts`, nested `Worker`, `indexedDB`, `caches` and similar APIs from
  its global scope and prototypes. On top of that, the worker is served with its own CSP:
  `default-src 'none'; script-src <origin>/pyodide/ 'wasm-unsafe-eval'; connect-src <origin>/pyodide/ <origin>/py/`.
  Learner code cannot reach the app's API, other sites, or the learner's cookies (harness fetches use
  `credentials: "omit"`). This is verified by e2e security tests.
- **Filesystem:** Python only sees Pyodide's in-memory virtual filesystem. It is reset along with the worker.
- **Secrets:** the browser holds no secrets. The AI Gateway credential and the DB URL exist only on the
  server, and a build test scans `.next/static` to make sure no credential or answer key is shipped.
- **Page CSP:** nonce + `'strict-dynamic'`, `connect-src 'self'`, `worker-src 'self'`, `frame-ancestors 'none'`,
  with no `'unsafe-eval'`.

**Residual risks (honest):**
1. **Grading happens on the client.** Tests run in the learner's browser, so a determined learner could fake
   "passed" results for their *own* progress. The server checks test ids, milestone order and required
   decisions, and it never sends solutions, hints or mastery-check answers before they are earned. But
   hidden test code *is* sent to the browser. This is a self-paced learning tool with no grades at stake,
   so this trade-off keeps untrusted code off the server entirely.
2. A malicious program can still use a lot of CPU or memory **in the learner's own tab** until the timeout
   terminates it.
3. Pyodide/WASM or browser sandbox escapes are outside the app's control. Keep Pyodide updated
   (the version is pinned in `package.json`; the worker URL is versioned).

## Security summary
- Passwords: scrypt (N=32768), NFKC-normalised, with constant-time comparison and a dummy hash for unknown users.
- Sessions: random tokens stored as sha256. Cookie `pt_session` is httpOnly, SameSite=Lax, and Secure in production. 30-day sliding expiry. "Log out everywhere" is supported.
- CSRF: every mutating request needs a same-origin `Origin`/`Sec-Fetch-Site`, a JSON content type and the per-session `X-CSRF-Token`.
- Rate limits (DB-backed) on auth, attempts, hints, code saves, events and the tutor.
- Every request body is validated with zod. Errors return generic 500s (details go only to server logs).
- Security never depends on AI instructions. The tutor gets the solution in its context **only** after the
  learner has unlocked it, and replies that look like full solutions are filtered on the server.

## AI Tutor

**The learner pays $0**: no API key, no model picker, no subscription. The model and provider are an
operator-side implementation detail. The learner sees neither in the UI.

- **Provider:** [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) through its OpenAI-compatible endpoint
  (`https://ai-gateway.vercel.sh/v1/chat/completions`). On Vercel deployments it authenticates **automatically
  via OIDC** (`VERCEL_OIDC_TOKEN`), so no key exists anywhere. `AI_GATEWAY_API_KEY` is an optional server-side
  fallback for local development only.
- **Why this provider:** every Vercel team gets **$5/month of free AI Gateway credit**. Buying credits
  and auto top-up are opt-in and stay **off**, so it cannot silently start charging.
- **Model:** `spacexai/grok-4.1-fast-non-reasoning` (primary), then `google/gemini-2.5-flash-lite` (fallback).
  Both were confirmed on the gateway's live model list (`/v1/models`) and are free-tier eligible. They are small, fast
  (low latency on a phone) and cheap, at $0.20/$0.50 and $0.10/$0.40 per million input/output tokens. Both are
  good at explaining code and reading tracebacks. Non-reasoning variants keep answers fast and short, which
  suits Socratic tutoring. If the primary returns 403/429/5xx, the fallback is tried. A 402 (quota exhausted)
  is not retried.
- **Staying within the free credit** (all server-side, `src/lib/server/tutor/config.ts`):
  - per-learner daily message cap (`TUTOR_DAILY_LIMIT`, default 30/day)
  - global daily cap (`TUTOR_GLOBAL_DAILY_LIMIT`, default 500/day)
  - **monthly budget guard** (`TUTOR_MONTHLY_BUDGET_USD`, default $4, below the $5 credit). Every call's token
    usage × price is recorded, and unknown models are costed pessimistically.
  - `max_tokens` = `TUTOR_MAX_OUTPUT_TOKENS` (default 600), bounded context, 30 s timeout, 8 requests/min per user.
  - Rough budget: about 3k input + 600 output tokens is about $0.001 per message, so roughly 4,000 messages/month.
  - At a cap, the learner sees a friendly "Daily tutor limit reached" state (or, if the monthly budget is used up, "AI Tutor
    unavailable, back next month"). Hints, error explanations and everything else keep working.
- **What the tutor sees:** built on the server, never trusted from the client. It gets the current lesson and exercise, the learner's
  code, output/traceback, recent attempts, hints used, concept mastery and recurring mistakes.
- **What it does:** it explains concepts, reviews code, interprets tracebacks, asks guiding questions, gives
  progressive hints, diagnoses misconceptions and explains why code works or fails. It adapts to mastery and avoids handing
  out solutions (the system prompt plus the server-side filter).
- **Adding a provider:** implement `TutorProvider` (`src/lib/server/tutor/provider.ts`) and register it in
  `getTutorProvider()`.

## Database

| Environment | Driver | Notes |
|---|---|---|
| local dev / tests | SQLite (`node:sqlite`) | `SQLITE_PATH`, default `./data/pytutor.db`. Auto-migrates. |
| production | Postgres (`pg`) | `DATABASE_URL=postgres://…` (e.g. Neon from the Vercel Marketplace). Run `npm run db:migrate`. |

SQLite is **refused** on Vercel production, because the filesystem there is ephemeral and progress would be lost.
The Postgres driver is covered by `tests/integration/postgres.test.ts`, which runs against PGlite (real
Postgres compiled to WASM) over the Postgres wire protocol.

## Deploying to Vercel (not done yet; steps for the owner)

1. Create or link a Vercel project and add a Postgres database (e.g. Neon via Marketplace), which sets `DATABASE_URL`.
2. Run `DATABASE_URL=… npm run db:migrate` once (and after schema changes).
3. Enable **AI Gateway** for the team. OIDC works automatically on deployments. **Do not buy credits** and leave
   **auto top-up off** (buying credits ends free-tier-only usage). Optionally set a budget under
   *AI Gateway → Usage & Budgets* as a second guard.
4. Deploy. Check `/api/health` (it reports DB status and a `tutor: true/false` configured flag, never secrets).

See `.env.example` for all variables.
