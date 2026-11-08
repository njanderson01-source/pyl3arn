# PYL3ARN

A personal web app that teaches Python from zero to "I can build small Python tools for AI work". You
run **real Python** (CPython compiled to WebAssembly with Pyodide) in the browser. It's built mobile-first for
an Android phone (tested at Galaxy S25 FE and Pixel 7 sizes) and also works on a 1280×720 touch laptop.

Learning loop: **learn → predict → run → inspect → modify → break → debug → explain → apply → build**.

**There are no accounts and no server database.** It's a single-learner app. All progress lives in your
browser (see [Your data](#your-data-local-first)). The only server-side feature is the stateless AI tutor endpoint.

## Quick start (local)

Requirements: Node **22.5+**.

```bash
npm install            # postinstall copies Pyodide into public/pyodide/<version>
npm run dev            # http://localhost:3000
npm run build && npm start   # production mode
```

Nothing else is needed. Without AI credentials the tutor shows an honest "unavailable" state, and everything
else still works.

## Tests

```bash
npm run typecheck
npm test                                  # Vitest: learner engine, repository, backups, tutor route, content, build-secret scan
CONTENT_STRICT=1 npm run test:content     # runs every lesson/review/drill/project solution AND starter through real Pyodide
npx playwright install chrome             # once (the config uses channel "chrome")
npm run build && npm run test:e2e         # Playwright: desktop, Pixel 7, Galaxy S25 FE (412×915) and Yoga C930 (1280×720 touch)
BASE_URL=https://<deployment> npx playwright test tests/e2e/live.spec.ts   # checks against a deployed site
BASE_URL=https://<deployment> npx playwright test tests/e2e/ai-terms.spec.ts --project=desktop --project=s25fe
SCREENSHOTS=1 npx playwright test tests/e2e/ai-terms.spec.ts --project=s25fe -g "capture"   # AI Terms screenshots
```

Locally, Playwright starts `next start` plus a **stub** server (`tests/e2e/tutor-stub.mjs`) that stands in for
the AI Gateway (chat and `/v1/credits`) and for Kimi. Local e2e tests never call a real model.

## Architecture

```
content/                   Curriculum as data: 7 stages, 35 concepts, 30 lessons, 7 projects, review items, drills, diagnostic
content/glossary/          AI Terms glossary as data (separate from the curriculum): terms-*.ts per category, schema.ts, index.ts
src/lib/learner/           Everything about the learner, running in the browser:
  types.ts                 versioned, zod-validated LearnerState + migrations
  engine.ts                pure functions: attempts, hint gating, mastery, review scheduling, projects, dashboard
  mastery.ts               mastery model (levels 0–5, review intervals)
  storage.ts               IndexedDB → localStorage → memory backends, with failure classification
  repository.ts            the only reader/writer: load/migrate, debounced atomic saves, retry, cross-tab sync
  backup.ts                versioned JSON backups with sha256 integrity check
  terms.ts                 AI Terms flashcards: Leitner spaced repetition, session picking, real counts
src/components/            UI (CodeLab, LessonView, ProjectView, TutorPanel, SettingsView, …), hand-written CSS
src/lib/runner/ + public/runner-worker.js + public/py/   Pyodide worker, grading harness, practice modules
src/lib/server/            Server-only: tutor providers, limits, request validation
src/app/api/tutor          Stateless tutor endpoint (GET status, POST ask)
src/app/api/health         Liveness (booleans only)
src/app/manifest.ts        Web app manifest (installable, icons in public/icons)
src/proxy.ts               Per-request CSP nonces (page CSP + a much stricter CSP for the Python worker)
```

## AI Terms (glossary + recall practice)

A reference and practice section at `/terms` ("AI Terms" in the top nav, "Terms" in the phone's bottom nav). It is
separate from the curriculum: it doesn't change lessons, their order or the 12-part structure.

- **Content** lives in `content/glossary/terms-*.ts` (one file per category: models, prompts, evaluation, systems,
  code). Each term has a plain-English definition, an example (often a Python snippet), "why it matters for AI
  evaluation", related terms, `aliases` (true synonyms, shown as "Also called") and `keywords` (search-only, never
  shown). Edit the data only; `tests/unit/glossary.test.ts` checks every field, duplicates, related links, and runs
  every snippet through real CPython (Pyodide) for syntax, plus the output of the self-contained ones.
  **Never rename a term id**: practice progress is keyed by it.
- **Browse**: search (matches names, synonyms, keywords and definitions; "kv cache" = "KV-cache"), a category
  filter, and a detail page per term with an **Ask Grok** button (same handoff as lessons, with a term-specific prompt
  that also asks Grok to check the definition).
- **Practice**: flashcards in sessions of 10 (due cards first, then new ones round-robin across categories). Tap
  "Show answer", then "Got it" or "Not yet". Missed cards get one second look at the end. "Got it" schedules the card
  1, 3, 7, 14, then 30 days later (local calendar days); "Not yet" makes it due again. **Learned** = remembered on two
  different days in a row (box 2+). Every answer is saved right away in the learner state (`state.terms`), so it is in
  IndexedDB, in backups (the restore dialog shows "N AI terms practised") and is cleared by Reset. The field is
  optional, so older states and backups still load and their checksums still verify.
- **Markdown**: the whole glossary is served at `/ai-terms.md`, copied by "Copy all as Markdown", and written to
  `../AI-TERMS.md` by `npm run terms:md`.

## Visual design
The look follows terafab.ai (measured tokens in `../terafab-design-notes.md`), written by hand in `src/app/globals.css`:
- Pure black `#000000` canvas, `#EDEDEE` text, `#FFFFFF` headings, `#939394` secondary text, `#868687` labels,
  `#212121` / `#383838` hairlines. No accent colour: focus rings and active states are white.
- Oversized light (300) Inter Tight headings with tight negative tracking; Inter for the interface; small
  sentence-case grey labels. Geist Mono only for code and program output. All three are SIL OFL fonts,
  self-hosted at build time via `next/font` (no runtime requests to Google, CSP intact).
- Open sections separated by 1px hairlines instead of cards; ruled rows for lists. Buttons have 2px corners:
  solid off-white primary, translucent-grey secondary.
- 0.22s ease hovers and a small page "rise"; both off with reduced motion.
- Dark is the default. Light (inverted) is an option in Settings, as is "Match my device".
- Every colour pair meets WCAG AA (checked by axe in `tests/e2e/a11y.spec.ts`, light and dark).

## Your data (local-first)

- Progress, code, attempts, mastery, reviews, projects, AI Terms practice, settings and tutor chats are stored in **IndexedDB**
  in this browser. If IndexedDB is blocked it falls back to localStorage. If both are blocked (some private modes)
  it keeps the data in memory and shows a clear warning that closing the tab will lose it.
- The app calls `navigator.storage.persist()` so the browser won't evict the data under storage pressure.
  Settings shows whether persistence was granted. Installing the app to the home screen makes a grant more likely.
- Saves are debounced, serialized and verified. If a save fails (storage full, blocked), a banner explains it
  and **Retry** writes again. Nothing is lost from the open tab in the meantime. When a tab closes right after
  a change, a synchronous journal copy makes sure that change isn't lost.
- If saved data can't be read (damaged or from an unknown version), it's set aside rather than overwritten,
  and the app tells you.
- **Devices don't share progress.** Phone and laptop each keep their own. To move progress, go to
  **Settings → Download backup** on one device and **Restore from backup** on the other. Backups are versioned JSON
  with a checksum. Restore validates the whole file, shows what it contains, asks for confirmation, and replaces
  everything atomically (if the write fails, nothing changes). Clearing site data or uninstalling the browser deletes
  progress, so keep a recent backup (e.g. in Google Drive).
- **Honest trust note:** all curriculum content ships to the browser now: lesson text, hidden tests, hints,
  solutions and mastery-check answers. Hint/solution gating is enforced by the UI only, and grading runs on your
  device, so "cheating" is technically possible. For a personal learning tool that's the right trade-off: no
  accounts, no database, no server cost, and it works offline once loaded.

## Safe execution

Learner code **never runs on the server**. It runs in a dedicated Web Worker in the browser:

- **Stop** or a timeout (10 s run, 20 s grading) terminates the worker and starts a fresh one.
- After loading, the worker deletes `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts`,
  `indexedDB`, `caches` and similar APIs. It's also served with its own CSP
  (`default-src 'none'; connect-src <origin>/pyodide/ <origin>/py/`), so Python code can't reach the tutor API,
  other sites, or your stored progress. The e2e security tests verify this.
- The Python filesystem is in-memory and is reset for every run. Command-line arguments (`sys.argv`) come from
  the **Arguments** box, because there's no real shell.
- The page CSP uses nonces and `'strict-dynamic'`, with no `unsafe-eval` and `frame-ancestors 'none'`. The app sets no cookies.
- Residual risks: heavy CPU/memory use in your own tab until the timeout, and browser/WASM sandbox bugs
  outside the app's control (Pyodide is pinned; the worker URL is versioned).

## AI Tutor

You never pick a model or enter a key. The provider is an operator decision, made on the server.

**Stateless:** the browser sends the question plus a compact, size-limited context (current code, output/error,
recent attempts, hints unlocked, mastery for the relevant concepts, recurring mistakes, and up to 8 earlier chat
turns). The server validates it with zod (64 KB body cap) and adds curriculum text **from its own copy of the
content, looked up by id**: instructions, test names, unlocked hints, lesson position, prerequisites and what
comes next. The solution is included only when you've unlocked it. The server stores nothing. Chats are kept
only in your browser.

**Teaching rules** (system prompt): guide rather than do, give progressive hints, **encourage prediction**
before explaining, walk through tracebacks, and never write the full solution before it's unlocked. A
server-side filter replaces replies that reproduce the locked solution. Lessons, hints and debugging guides
remain the main teaching material. The tutor supports them and is never the only source.

### Private access code
The tutor is **private**. The server needs `TUTOR_ACCESS_CODE` (chosen by the owner) and `TUTOR_TOKEN_SECRET`
(random, at least 32 characters, stored only in Vercel). **If either is missing, the tutor is disabled, never open.**
- On each device you enter the code once (AI Tutor panel → "Enter tutor access code"). The server compares it in
  constant time and returns a signed device token (HMAC-SHA256 with `TUTOR_TOKEN_SECRET`, valid for a year). The
  browser keeps only that token (localStorage on this device, not in backups). The code itself is never stored.
- Every `/api/tutor` call must carry the token (`Authorization: Bearer …`). Without it the API answers 401
  "locked" and no AI provider is called. Rotating either the code or the secret invalidates every token.
- Brute-force protection (in memory, per instance): 5 wrong codes from one IP within 15 minutes lock that IP out
  of redeeming for 15 minutes. 50 wrong codes overall in an hour pause redeeming for everyone until the hour ends
  (tokens that were already issued keep working). Every wrong code gets the same message.
- Settings → "Forget code on this device" deletes the token.
- Lessons, the code lab, hints, tests, projects and backups never need the code.

### Provider order
1. **Kimi on the Moonshot Open Platform (primary)**: `https://api.moonshot.cn/v1`, OpenAI-compatible, key in
   `KIMI_API_KEY` (encrypted, server-only). The Open Platform is Moonshot's product for self-built apps.
   - **Model: `kimi-k2.6`, thinking disabled** (`thinking: {type: "disabled"}`, temperature 0.6 as the model requires).
     The key's model list offers `kimi-k2.6` and `kimi-k2.7-code`. Both cost ¥6.50 per 1M input tokens (cache miss)
     and ¥27 per 1M output tokens (2026-09 list prices). k2.6 is the general model: it explains well to beginners,
     and without thinking it's fast (~4 s) and never bills hidden reasoning tokens. `MOONSHOT_MODEL` overrides it.
   - **Cost per message:** a real tutor request was 818 input + 138 output tokens ≈ **¥0.009**. Worst case (large
     code + history, full 600-token answer) ≈ ¥0.04. The ¥13.61 voucher, minus the ¥0.50 reserve, covers roughly
     **1,400 typical messages** (at least ~330 even if every message were worst case).
   - **Hard $0 guard:** before every call the server reads `GET /users/me/balance` (cached 60 s; spending since
     the last read is subtracted locally). It calls the model only if `voucher_balance` ≥ ¥0.50 reserve
     (`TUTOR_MOONSHOT_MIN_VOUCHER_CNY`) **plus** the request's worst-case cost (every input token at the uncached
     price + the full `max_tokens`). `cash_balance` is ignored: when the voucher runs low the tutor says "free
     credit used up" even if cash exists. If the balance can't be read, the tutor **fails closed** (no model call).
   - Limits: its own daily cap (`TUTOR_KIMI_DAILY_LIMIT`, default 40) and 3 requests/minute (`TUTOR_MOONSHOT_RPM`),
     matching the account's Tier0 rate limit.
2. **Vercel AI Gateway (later fallback)**: OpenAI-compatible, authenticated by the deployment's OIDC token, so no
   key exists. It uses the team's free monthly credit, which Vercel only unlocks once a card is on file, so it
   stays inactive until then. No credits are purchased and auto top-up stays off. A budget guard skips it while
   the balance is below `TUTOR_GATEWAY_MIN_BALANCE_USD` (default $1). Models: `TUTOR_MODELS`.
3. *Not in the default order:* `kimi` (Kimi Code membership endpoint, `api.kimi.com/coding/v1`). It's kept in the
   code, but membership keys are meant for coding tools, and that endpoint reportedly only accepts recognised
   coding-agent clients.

`TUTOR_PROVIDERS` sets the order (default `moonshot,gateway`; `none` switches the tutor off).

### Ask Grok (handoff, no code needed)
Next to the tutor there's an **Ask Grok ↗** button. It works without the access code and while the in-app tutor is
unavailable; in the "unavailable / free credit used up" state it's shown as the recommended alternative. It builds
a self-contained tutoring prompt from the same context the in-app tutor gets: lesson and position, concepts with
mastery levels, task instructions, automated checks, attempts, last result and failing checks, hints opened, recurring
mistakes, current code, output and traceback. The prompt asks Grok to be a Socratic tutor that guides, asks for
predictions, and doesn't give the full solution. The prompt is built in the browser from curriculum text and this
device's data only: no access code, device token or server secret is an input, and token-shaped strings are
redacted as a last pass.
- It copies the prompt and opens grok.com in a new tab. `https://grok.com/?q=…` was verified to prefill the message
  (Grok asks "Send this message?" and sends nothing until you confirm). Links up to ~4 KB worked; ~8 KB was
  rejected (403). So the app uses the full prompt if the link is ≤ 4,000 characters, a compact version if that fits,
  and otherwise plain grok.com plus paste.
- If the Clipboard API fails (common on some Android browsers), a read-only box with **Select all** appears.

### Tutor limits (exact guarantee)
- Per client IP: 6 requests/minute and `TUTOR_DAILY_LIMIT` (default 40) per UTC day. Global: `TUTOR_GLOBAL_DAILY_LIMIT`
  (default 300) per UTC day. Kimi: `TUTOR_KIMI_DAILY_LIMIT` (default 40) per UTC day. Also `max_tokens` 600
  and a 30 s timeout. Requests that no provider answered aren't counted.
- These counters are **in memory, per server instance** (there's no database). A low-traffic app normally runs on
  one warm instance, but a cold start or a second instance begins with fresh counters. So they're
  **best-effort abuse throttles, not hard guarantees**.
- The **hard money guarantee** comes from the gateway itself: with no purchased credits and no auto top-up, the
  gateway can't spend beyond the free credit. The balance check is an extra early stop. On the Kimi side, the
  owner's subscription quota is the hard limit, and the Kimi cap is best-effort protection for it.
- At a limit you see "Daily tutor limit reached" or "AI Tutor unavailable", with the reason in plain words.
  Everything else keeps working.

## Deploying (Vercel Hobby)

1. `vercel link` (project `python-ai-tutor`), then `vercel deploy --prod`. No database or integrations are needed.
2. AI Gateway works through OIDC automatically. **Don't buy credits and leave auto top-up off.**
3. Tutor secrets (encrypted, server-only; values are piped, never typed into logs):
   `printf %s "$KIMI_API_KEY" | vercel env add KIMI_API_KEY production`,
   `printf %s "$TUTOR_ACCESS_CODE" | vercel env add TUTOR_ACCESS_CODE production`,
   `openssl rand -base64 48 | tr -d '\n' | vercel env add TUTOR_TOKEN_SECRET production`,
   `printf moonshot,gateway | vercel env add TUTOR_PROVIDERS production`, then redeploy.
4. Check `/api/health`. It returns only booleans: `tutor`, `accessCodeConfigured`, `moonshotConfigured`, `kimiConfigured`, `gatewayConfigured`.

See `.env.example` for all variables.

## Offline use

`src/app/sw.js/route.ts` builds a service worker at build time. After the first online visit, it waits about 2.5 s and then downloads every page in the background. That covers all lessons, projects, AI Terms entries, the dashboard, Learn, Review, Lab, Gym, Progress, Settings, Onboarding and Diagnostic, plus every `/_next/static` asset those pages use, the self-hosted Pyodide runtime (`/public/pyodide/<ver>`, about 13 MB) and the `/py` practice modules. In total that is about 190 files and about 24 MB of Cache Storage.

The cache is named `pyl3arn-<build>`. When a new build activates, it deletes the older caches. Immutable files (`/_next/static`, `/pyodide`) are reused from the old cache, so they aren't downloaded again.

When the app is online, pages load from the network first. When it's offline, they come from the cache. `/api/*` (the AI tutor) always goes to the network, and the UI shows an honest "you're offline" message when it can't connect. Progress stays in IndexedDB, as before. The test is `tests/e2e/offline.spec.ts`.
