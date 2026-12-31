# PYL3ARN

A personal web app that teaches Python from zero to "I can build small Python tools for AI work". You
run **real Python** (CPython compiled to WebAssembly with Pyodide) in the browser. It is built mobile-first
and also works on a laptop.

Learning loop: **learn → predict → run → inspect → modify → break → debug → explain → apply → build**.

**There are no accounts and no server database.** It is a single-learner app. All progress lives in the
browser (see [Your data](#your-data-local-first)). The only server-side feature is the optional, stateless AI tutor endpoint.

The public demo is [https://python-ai-tutor-pi.vercel.app](https://python-ai-tutor-pi.vercel.app). On that deployment `/api/health` reports the in-app tutor as off because no model provider is configured. The lesson panel still shows the access-code gate.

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

The look is written by hand in `src/app/globals.css`:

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
  progress, so keep a recent backup.
- **Honest trust note:** all curriculum content ships to the browser now: lesson text, hidden tests, hints,
  solutions and mastery-check answers. Hint/solution gating is enforced by the UI only, and grading runs on the
  device, so "cheating" is technically possible. For a personal learning tool that's the right trade-off: no
  accounts, no database, no server cost, and it works offline once loaded.

## Safe execution

Learner code **never runs on the server**. It runs in a dedicated Web Worker in the browser:

- **Stop** or a timeout (10 s run, 20 s grading) terminates the worker and starts a fresh one.
- After loading, the worker deletes `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts`,
  `indexedDB`, `caches` and similar APIs. It's also served with its own CSP
  (`default-src 'none'; connect-src <origin>/pyodide/ <origin>/py/`), so Python code can't reach the tutor API,
  other sites, or stored progress. The e2e security tests verify this.
- The Python filesystem is in-memory and is reset for every run. Command-line arguments (`sys.argv`) come from
  the **Arguments** box, because there's no real shell.
- The page CSP uses nonces and `'strict-dynamic'`, with no `unsafe-eval` and `frame-ancestors 'none'`. The app sets no cookies.
- Residual risks: heavy CPU/memory use in the tab until the timeout, and browser/WASM sandbox bugs
  outside the app's control (Pyodide is pinned; the worker URL is versioned).

## AI Tutor

The tutor is optional. The learner never picks a model or enters a provider key. The provider is an operator decision, made on the server.

On the public demo the tutor cannot answer: `/api/health` reports `"tutor": false` because no model provider is configured, even though an access code is set. The UI still shows the private access-code form. Lessons, hints, tests, and projects do not need the tutor.

When the server has `XAI_API_KEY`, the in-app tutor runs on the Grok API and the tutor panel says **Powered by Grok (xAI)**.

**Stateless:** the browser sends the question plus a compact, size-limited context (current code, output/error,
recent attempts, hints unlocked, mastery for the relevant concepts, recurring mistakes, and up to 8 earlier chat
turns). The server validates it with zod (64 KB body cap) and adds curriculum text **from its own copy of the
content, looked up by id**: instructions, test names, unlocked hints, lesson position, prerequisites and what
comes next. The solution is included only when the learner has unlocked it. The server stores nothing. Chats are kept
only in the browser.

**Teaching rules** (system prompt): guide rather than do, give progressive hints, **encourage prediction**
before explaining, walk through tracebacks, and never write the full solution before it's unlocked. A
server-side filter replaces replies that reproduce the locked solution. Lessons, hints and debugging guides
remain the main teaching material. The tutor supports them and is never the only source.

### Private access code
The tutor is **private**. The server needs `TUTOR_ACCESS_CODE` (chosen by the owner) and `TUTOR_TOKEN_SECRET`
(random, at least 32 characters). **If either is missing, the tutor is disabled, never open.**
- On each device the learner enters the code once (AI Tutor panel → "Enter tutor access code"). The server compares it in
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
1. **Grok on the xAI API (default when `XAI_API_KEY` is set)**: OpenAI-compatible Chat Completions at `https://api.x.ai/v1`. The key stays on the server and is never sent to the browser.
   - **Model: `grok-4.3`**, the current low-cost fast chat model on [docs.x.ai](https://docs.x.ai/developers/models/grok-4.3). `XAI_MODEL` overrides it.
   - The tutor sends the lesson context and asks for a short reply. `max_tokens` defaults to 800.
2. **Kimi on the Moonshot Open Platform (fallback when `KIMI_API_KEY` is set)**: `https://api.moonshot.cn/v1`, OpenAI-compatible, key in `KIMI_API_KEY` (server-only).
   - **Model: `kimi-k2.6`, thinking disabled** (`thinking: {type: "disabled"}`). `MOONSHOT_MODEL` overrides it.
   - **Hard $0 guard:** before every call the server reads the voucher balance. It calls the model only if the voucher covers a reserve (`TUTOR_MOONSHOT_MIN_VOUCHER_CNY`) **plus** the request's worst-case cost. Cash balance is ignored. If the balance can't be read, the tutor **fails closed** (no model call).
   - Limits: its own daily cap (`TUTOR_KIMI_DAILY_LIMIT`, default 40) and 3 requests/minute (`TUTOR_MOONSHOT_RPM`).
3. *Not in the default order:* Vercel AI Gateway (`gateway`) and Kimi Code (`kimi`). They stay available through `TUTOR_PROVIDERS`.

If neither `XAI_API_KEY` nor `KIMI_API_KEY` is set, the tutor shows the existing unavailable state. It does not invent an answer. `TUTOR_PROVIDERS` can override the order; `none` switches the tutor off. The public demo currently has no provider configured.

### Ask Grok (handoff, no in-app model call)
Next to the tutor there's an **Ask Grok ↗** button. It works without the access code and while the in-app tutor is
unavailable; in the "unavailable / free credit used up" state it's shown as the recommended alternative. It builds
a self-contained tutoring prompt from the same context the in-app tutor gets: lesson and position, concepts with
mastery levels, task instructions, automated checks, attempts, last result and failing checks, hints opened, recurring
mistakes, current code, output and traceback. The prompt asks Grok to be a Socratic tutor that guides, asks for
predictions, and doesn't give the full solution. The prompt is built in the browser from curriculum text and this
device's data only: no access code, device token or server secret is an input, and token-shaped strings are
redacted as a last pass.
- It copies the prompt and opens grok.com in a new tab. `https://grok.com/?q=…` can prefill the message
  (Grok asks "Send this message?" and sends nothing until the learner confirms). The app uses the full prompt if the link is ≤ 4,000 characters, a compact version if that fits,
  and otherwise plain grok.com plus paste.
- If the Clipboard API fails, a read-only box with **Select all** appears.
- Ask Grok does not send the question through this app's server. The in-app tutor is the path that uses `XAI_API_KEY`.

### Tutor limits
- Per client IP: 6 requests/minute and `TUTOR_DAILY_LIMIT` (default 40) per UTC day. Global: `TUTOR_GLOBAL_DAILY_LIMIT`
  (default 300) per UTC day. Kimi: `TUTOR_KIMI_DAILY_LIMIT` (default 40) per UTC day. Also `max_tokens` 800
  and a 30 s timeout. Request fields are size-capped. Requests that no provider answered aren't counted.
- These counters are **in memory, per server instance** (there's no database). They are
  **best-effort abuse throttles, not hard guarantees**.
- At a limit the UI shows "Daily tutor limit reached" or "AI Tutor unavailable", with the reason in plain words.
  Everything else keeps working.

## Deploying (Vercel)

1. Deploy the `app/` directory as a Next.js project. No database is needed.
2. Tutor secrets, if you want the in-app tutor on: `XAI_API_KEY` (and optionally `XAI_MODEL`), `TUTOR_ACCESS_CODE`, and `TUTOR_TOKEN_SECRET`. `KIMI_API_KEY` enables the Kimi fallback. `TUTOR_PROVIDERS` can override the order.
3. Check `/api/health`. It returns only booleans: `tutor`, `accessCodeConfigured`, `xaiConfigured`, `moonshotConfigured`, `kimiConfigured`, `gatewayConfigured`.

See `.env.example` for all variables.

## Offline use

`src/app/sw.js/route.ts` builds a service worker at build time. After the first online visit, it waits about 2.5 s and then downloads every page in the background. That covers all lessons, projects, AI Terms entries, the dashboard, Learn, Review, Lab, Gym, Progress, Settings, Onboarding and Diagnostic, plus every `/_next/static` asset those pages use, the self-hosted Pyodide runtime (`/public/pyodide/<ver>`) and the `/py` practice modules.

The cache is named `pyl3arn-<build>`. When a new build activates, it deletes the older caches. Immutable files (`/_next/static`, `/pyodide`) are reused from the old cache, so they aren't downloaded again.

When the app is online, pages load from the network first. When it's offline, they come from the cache. `/api/*` (the AI tutor) always goes to the network, and the UI shows an honest "you're offline" message when it can't connect. Progress stays in IndexedDB. The test is `tests/e2e/offline.spec.ts`.
