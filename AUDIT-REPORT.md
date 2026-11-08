# Python for AI Tutor: independent ship-readiness audit

- **Date:** 2026-09-25 to 26 (CT)
- **Auditor stance:** skeptical reviewer. I did not build this app.
- **Scope:** `/workspace/pytutor/app` and the live app at https://python-ai-tutor-pi.vercel.app
- **Source of truth:** `SPEC.md` plus `SPEC-v2-changes.md`. Where they differ, v2 wins.
- **Final state:** commit `8480c16` (fixes) and `892d9a0` (test config). Deployed to production and re-verified live.
- **Not changed:** curriculum content, order and structure, and the visual design.

## Verdict

**Ready to ship as a personal, single-learner app.** I found no critical or high-severity issues. I fixed one Medium issue (a runner denial of service that lasted until page reload) and eight Low issues, and added tests for each. Every automated suite passes, both locally and against the live deployment.

The only spec deviations are documented choices NJ made:

- The AI tutor uses NJ's personal Moonshot key. It spends voucher credit only, behind a hard $0 guard that fails closed.
- Learner data lives in the browser (IndexedDB) with backup and restore files. There is no server database.

These are limitations, not defects.

## Findings by severity (all fixed unless noted)

| # | Sev | Finding | Fix / evidence |
|---|---|---|---|
| 1 | **Medium** | Learner code that monkeypatched a stdlib module (e.g. `json.dumps = …`, `os.listdir = None`, `del os.makedirs`, `traceback.TracebackException = None`) broke the Python runner for the rest of the tab session. Every later run threw an InternalError until a reload. This is easy to trigger by accident as a beginner. | `public/py/sandbox.py` now snapshots the `__dict__` of every baseline module plus the `sys` hooks (meta_path, path_hooks, path, displayhook, excepthook) and the `__main__` callables. It restores only the attributes that changed, both before each run and right after learner code finishes, so hidden tests can't be spoofed by patched modules either. As a second safety net, `runner.ts` (RUNNER_REV bumped to 3) catches any InternalError, shows a friendly message and respawns the worker. Tests: unit *"a program that monkeypatches standard-library modules can't break later runs"* (5 hostile programs, plus a check that grading still works and isn't fooled); e2e *"a program that monkeypatches the standard library can't break later runs"* (4 profiles, and live). |
| 2 | Low | `readJson` buffered the whole request body before checking its size when `Content-Length` was absent (chunked uploads). It also compared UTF-16 character counts, not bytes, so multi-byte text could exceed the cap. | Streams the body and aborts at the byte cap. Invalid UTF-8 now returns a 400. Integration tests: *"rejects a chunked body with no Content-Length…"*, *"counts bytes, not characters"*, *"rejects invalid UTF-8"*. Live: 200 KB body gets 413 (plain and chunked). |
| 3 | Low | The AI Gateway pre-check **failed open**: if the credit balance couldn't be read, the gateway was still called. That contradicts v2's $0 rule, and the Moonshot guard already fails closed. | The pre-check now fails closed. Test: *"fails closed: skips the gateway when its credit balance can't be read"*. |
| 4 | Low | Markdown: `[x](//evil.com)` and `/\evil.com` matched the same-site link pattern, producing a protocol-relative link that opened in the same tab with no `rel`. | The link regex rejects `//` and `/\`. Test: `tests/unit/markdown.test.tsx`. Existing coverage confirms no raw HTML and no `javascript:` or `data:` links. |
| 5 | Low | Markdown blockquote nesting recursed without limit (a stack overflow from thousands of `>` characters in tutor text). | Capped at depth 5. Test: *"caps blockquote nesting…"* (20,000 `>` characters render fine). |
| 6 | Low | Backup integrity bypass: the checksum was only checked when `stateVersion === STATE_VERSION`, so deleting `stateVersion` skipped it. | `stateVersion` must be an integer from 1 to the current version. Test: *"hostile backups with a recomputed checksum can't bypass validation or crash the app"*. This test also covers wrong types, `__proto__` keys and unknown lesson ids (the dashboard, review queue and mastery don't crash), plus the 25 MB cap. |
| 7 | Low | The restore picker read the entire file into memory before the 25 MB check, so a multi-GB file could crash the tab. | The code now checks `file.size` before reading. e2e: *"a file far too large to be a backup is refused before it is read"*. |
| 8 | Low | If the tutor status request failed (offline), the panel showed an error with no way to retry except a reload. | Added a "Try again" button that uses existing styles. e2e: *"network failure: clear message, lesson keeps working, Try again recovers"*. |
| 9 | Low (hygiene) | Leftovers: `data/pytutor.db*` (the SQLite file from before v2), a stale `.env.local` holding an old Vercel OIDC token, an unused `codemirror` dependency, an unlisted `@lezer/highlight` dependency, a stale "httpOnly session cookie" comment in the worker, and no ESLint setup at all. | Checked that none were referenced, tracked or deployed (`.vercelignore` excludes both; the live deployment file list has no `data/`). Then removed the DB and `.env.local`, uninstalled `codemirror`, added `@lezer/highlight`, fixed the comment, and set up ESLint (`npm run lint`). |
| 10 | Info (not fixed, by design) | Learner code can bypass the Python-level import blocker (via `gc`/`__main__`) and can `postMessage` fake grade results, so a learner can cheat their own progress. | The real boundary is the Web Worker. It has no network APIs and runs under a `default-src 'none'` CSP. There is no shared server state, so cheating only affects that learner's own local progress. Accepted. |
| 11 | Info | Tutor rate limits and the access-code lockout are held in memory per serverless instance. The global lockout (50 wrong codes per hour) means someone with many IPs could block *new-device* unlocks for an hour. Existing tokens keep working. | Accepted for a personal app. The Moonshot $0 guard does not depend on these counters. |
| 12 | Info | Concurrent tutor calls could in theory push the Moonshot voucher slightly into arrears. | Mitigated by a ¥0.50 reserve, worst-case cost reservation for in-flight calls, and a 3-requests-per-minute upstream limit. |

The code review found these areas **sound**:

- **Page CSP:** nonce-based with `strict-dynamic`.
- **Worker CSP:** limited to `/pyodide/` and `/py/`. The CSP can't be poisoned: a spoofed `X-Forwarded-Host` is ignored by Vercel.
- **Security headers:** HSTS preload, `X-Frame-Options: DENY`, nosniff, COOP and Permissions-Policy are all present.
- **Worker isolation:** the worker deletes its network APIs. Timeouts and Stop terminate the worker, and a fresh interpreter starts for each run.
- **Access code and tokens:** HMAC token checked in constant time (timingSafeEqual on the digest), 365-day expiry, clock-skew check, rotating the code or secret revokes tokens, only the token is stored (never the code), and wrong codes get a generic message.
- **Tutor API:** zod caps on every field, a 64 KB body cap, same-origin and JSON-only checks, per-IP minute/day limits plus a global cap (refunded when every provider fails), and a filter that blocks replies leaking the locked solution.
- **Error handling:** `errorResponse` returns only a generic 500 message; there are no stack traces or paths (asserted in the e2e test).
- **Ask Grok:** prompts contain no tokens or codes, token-shaped strings are redacted, and the URL is capped at about 4 KB.
- **State loading:** migrations reject newer or invalid states. Unreadable saved data is set aside under a quarantine key rather than deleted.

## Check results (with numbers)

| Check | Result |
|---|---|
| `tsc --noEmit` | **0 errors** |
| ESLint (new: next core-web-vitals + typescript) | **0 errors, 7 warnings**. All 7 are React Compiler advisory rules (`react-hooks/refs` for the latest-value-ref pattern; `set-state-in-effect` for loading on mount). They were reviewed as intentional and downgraded to warnings with a comment. |
| `next build` (16.3.6, Turbopack) | **Success, 0 warnings.** 17 routes plus the proxy. |
| `npm audit` (prod and all) | **0 vulnerabilities** |
| Outdated | Only dev/major bumps (`@types/node` 26, eslint 10, typescript 7, vitest 5.0.2). No runtime security updates are pending. |
| Secret scan | 0 occurrences of the key or access-code values in `.next/static`, `public`, `src`, `content`, `tests`, git history or the live-results JSON files. `build-secrets` integration tests pass. |
| Unit + integration + audit (vitest) | **100/100 passed, 8 files.** Includes 45 tutor/API/access/$0-guard integration tests, the Pyodide harness, learner/backup, mastery, Markdown and the content audit. |
| **Content audit** (`tests/audit/content-audit.test.ts` runs every item in real Pyodide; output in `audit-content.json`) | 30 lessons (**30/30 have all 12 parts**), 7 stages, 35 concepts. **Exercises 30/30, drills 32/32, review items 35/35, project milestone variants 30/30** (7 projects, 21 milestones including decision branches). Each one passed all four checks: the reference solution passes, the starter code fails, empty code fails, and results are deterministic. **Diagnostic 10/10** resolve to real lessons/concepts; review items resolve 35/35; every concept (35/35) has a review item. **0 problems.** |
| Full Playwright, 4 profiles (desktop, Pixel 7, **Galaxy S25 FE**, Yoga C930) | **185 passed, 0 failed, 0 flaky, 23 skipped** (the skips are live-only and screenshot specs) in 22.9 min. Includes the new `edge.spec.ts` (8 tests × 4 profiles). |
| Accessibility (axe, light + dark, keyboard) | Passed on all 4 profiles: 0 serious or critical violations; skip link and visible focus work. |
| Live 20-step acceptance (S25 FE + desktop) | **2/2 passed, 20/20 steps each.** One real tutor message per profile, served by Moonshot kimi-k2.6. The tutor did not dump the solution, and the Ask Grok prompt contained no token or code. |
| Live edge cases (`edge.spec.ts` against production, S25 FE + desktop) | **16/16 passed** |
| Live curl probes | Health returns booleans only. Forged token gets 401 with a `locked` status. A 200 KB body gets **413** (plain and chunked), and a 200 KB body to `/access` gets 413. Bad JSON gets 400, a cross-site origin gets 403, and PUT gets 405. Security headers and the worker CSP are present. |
| Edge cases covered | An infinite loop is stopped by Stop and by the 10-second timeout (the runner recovers). Huge output (a 1M-line loop, and one 5 MB line) triggers OutputLimitExceeded. `input()` with lines works, and with none shows EOFError "Input ran out". Network failure shows a clear message with Retry. A bad token shows the access form. Oversized, bad-JSON and cross-site requests are refused. Corrupt, foreign, too-new, tampered, forged-checksum and oversized backups are rejected with nothing changed. Clearing storage mid-session gives a clean fresh start with no page errors. Blocked storage and save failures show honest warnings with Retry. |
| Cost | The Moonshot voucher went from ¥13.54644 to **¥13.52852** after the two live messages. Cash stayed at **0**. |

## Requirements matrix

Legend: **C** = COMPLETE, **P** = PARTIAL, **B** = BLOCKED, **N** = NOT IMPLEMENTED

| Spec item | Status | Evidence |
|---|---|---|
| 1. Dashboard (position, next action, mastery, activity, projects, review) | C | Unit: *dashboard: empty state… (no percentages)*. e2e: *complete a whole project… see it on the dashboard after reload*. Live steps 17 and 20. |
| 2. Curriculum (progressive, prerequisites, all topics, including the v2 additions) | C | Content audit: 30 lessons across 7 stages, from foundations to AI workflows. The content structure tests check prerequisites and order. |
| 3. Lessons with all 12 parts | C | Content audit 30/30. e2e: *prediction step…*, *mastery check is graded…* |
| 4. Code Lab (editor, highlighting, line numbers, run/stop, output, errors, reset, starter, autosave, exercise/project integration, real execution) | C | `runner.spec`, `learning.spec`, `project.spec`. Persistence: *progress, code and settings survive a reload*. Live steps 5–10. |
| 5. Safe execution (timeout, limits, filesystem/network/process isolation, cleanup, no secrets) | C | `security.spec` (*worker has no network APIs…*, worker CSP). `runner.spec` (timeout, Stop, output cap, fresh files each run). Monkeypatch-recovery tests. `build-secrets` tests. |
| 6. Exercises (tests, validation, feedback, hints, retries, solution reveal; behaviour-based) | C | *exercise: tests grade, hints unlock in order, solution gated, pass recorded*. Content audit (solution passes, starter fails). |
| 7. Hints 1–3, then solution; never immediate | C | Same learning test. Unit: *gates hints progressively and the solution behind 3 hints + an attempt*. |
| 8. Debugging drills (all listed error kinds, plus v2 incorrect data handling) | C | 32 drills verified by the content audit. Content structure tests cover error-kind coverage. |
| 9. Projects (7 listed, need decisions) | C | 7 projects / 21 milestones verified by the content audit. e2e: *project milestone: decision required…* |
| 10. AI Tutor (full context, teaches rather than dumps, basic Q&A) | C (with deviation) | Tutor integration and e2e suites, and live step 16 with a real reply and no solution dump. The deviation is the personal Moonshot key (see Risks). The app is fully usable without the tutor: *shows an honest unavailable state and the lesson still works*. Ask Grok is the fallback. |
| 11. Learner model persisted (completion ≠ mastery) | C | Unit: repository/engine tests. Mastery unit tests. |
| 12. Mastery levels 0–5 based on performance | C | 8 `computeMastery` unit tests |
| 13. Targeted review with new examples | C | Unit: *schedules review after three failed attempts*. The review items are distinct from lesson items (35/35 verified). |
| 14. Progress dashboard, no fake precision | C | Dashboard unit test asserts there are no percentages. |
| 15. Persistence surviving refresh and return | C per v2 (the v1 "not solely browser" part is superseded) | IndexedDB, falling back to localStorage, then memory with an honest warning. Backup/restore. `persistence.spec` (reload, reopening the browser, backup round-trip, corrupt backups, blocked storage, save failure). Live steps 18–20. |
| 16. Onboarding (short, first program fast) | C | `smoke.spec`, live steps 1–3 |
| 17. Optional diagnostic | C | Diagnostic 10/10 resolved (content audit). `/diagnostic` route. |
| 18. Mobile first-class (Android) | C | Full suite on Pixel 7 and S25 FE. `devices.spec` (phone keyboard, Yoga touch, installable manifest). Live on S25 FE. |
| 19. Accessibility | C | `a11y.spec` on 4 profiles, light and dark |
| 20. Settings (theme, editor, font, reset with confirmation, account controls only if auth exists, per v2) | C | *reset requires typing RESET*. Settings persistence test. There is no auth, so there are no account controls (v2). Tutor access "forget" is tested. |
| 21. Error, loading and empty states (execution, timeout, save, network, AI, validation, auth, unavailable) | C | `runner.spec`, `persistence.spec` (save failure and blocked storage), `edge.spec` (network, bad token), `tutor.spec` (unavailable, lockout), `askgrok.spec` (clipboard failure) |
| Architecture (separated layers; curriculum editable without UI changes) | C | `content/` is separate from `src/lib/{runner,learner,server}` and the components |
| Security (untrusted input, no secrets client-side, not dependent on AI instructions) | C | This review, `security.spec`, `build-secrets`, the solution-leak filter, zod caps, live probes |
| Testing (running-app coverage of all areas) | C | 100 vitest + 185 Playwright + 16 live edge + 2 live acceptance tests |
| Phase 12: production build + verified live deployment | C | `next build` succeeded. Deployed commit `8480c16`, verified live. |
| v2: $0 ongoing cost | C (documented deviation) | No paid infrastructure (Vercel Hobby, no DB). The tutor spends voucher credit only, behind a fail-closed guard (*Moonshot hard $0 guard* tests; gateway now fails closed too). Cash balance is 0. |
| v2: no auth just for appearance | C | No accounts and no cookies (*the app sets no cookies at all*) |
| v2: curriculum additions, incorrect-data drills | C | Content audit |
| v2: dashboard/progress with no fake stats, and empty states | C | Dashboard unit test |
| v2: review varies problems and tests transfer | C | Review items differ from lesson items (content audit) |
| v2: persistence-failure error states | C | *save failure… working Retry*, *storage blocked…* |
| v2: tutor is never the only source; encourages prediction; uses curriculum context | C | Hints and solutions work while the tutor is locked. The system-prompt assertions check "Encourage prediction" and the lesson context. |
| 20-step acceptance | C | Live, 20/20 steps on both S25 FE and desktop |

No item is PARTIAL, BLOCKED or NOT IMPLEMENTED.

## Remaining risks and limitations

1. **Data is local to one browser.** Clearing site data, or switching phone or browser, loses progress unless the learner restores a backup file. The app explains backups in onboarding and makes them reachable from the nav. There is no cross-device sync.
2. **Personal Moonshot key for the tutor.** This deviates from v2's "no API keys" but was explicitly requested by NJ. It is voucher-only, keeps a ¥0.50 reserve, and fails closed. When the voucher (about ¥13.5) runs out, the tutor shows "unavailable" and Ask Grok takes over. The Vercel AI Gateway stays inactive (no card), which is safe.
3. **Rate limits and the lockout are in memory per instance.** They are good enough for one learner, but not a hard global guarantee.
4. **The Python-level sandbox is defense in depth only.** The real isolation boundary is the browser Web Worker plus CSP. Self-cheating on local progress is possible.
5. **Tutor quality depends on a third-party model.** Answers are filtered for full-solution leaks, but the model can still be wrong.
6. **7 ESLint advisory warnings** remain. They are intentional patterns, not bugs.
7. **About 23 minutes for the full e2e run.** The Galaxy S25 FE is emulated in Playwright (device profile) and was not tested on physical hardware.

## Addendum, 2026-09-28 (CT): "AI Terms" section

- **Change:** new reference and recall-practice section at `/terms`. Commit `8010743`, deployed to production
  (deployment `dpl_3AbxbstsgvYqF8Y8KECE4CT9g6XU`, ready 5:17 PM CT) and verified live.
- **Not changed:** the curriculum (lessons, order, 12-part structure). `git diff 892d9a0..8010743 -- content ':!content/glossary'`
  is empty. The in-app tutor stays off (`TUTOR_PROVIDERS` untouched; live `/api/health` reports `"tutor": false`).
  Ask Grok still works, and there is now a term version of it.

### What was added

| Area | Detail |
|---|---|
| Content | `content/glossary/terms-*.ts`: **90 terms in 5 categories**: How models work 19, Prompts and outputs 15, Evaluation and safety 24, APIs and systems 16, Code and data basics 16. Each has a definition, an example (53 with a Python snippet), why it matters for evaluation, and related terms. `aliases` holds true synonyms only (shown as "Also called"). `keywords` holds search-only words. The content is plain data with a zod schema, and editing it needs no UI changes. |
| UI | "AI Terms" appears in the top nav and as "Terms" in the phone's bottom nav. The list has search (ignores case, hyphens and underscores) and a category filter. Each term has a detail page with related-term links, a code block that scrolls by keyboard, the learner's own practice status, and **Ask Grok**. Ask Grok reuses the existing component, which now also accepts a custom prompt. The term prompt also asks Grok to point out anything in the definition that is wrong or oversimplified. |
| Practice | Flashcards in sessions of 10: due cards first, then new ones round-robin across categories. The learner sees the term, taps **Show answer**, then taps **Got it** or **Not yet**. Missed cards come back once at the end of the session. Scheduling uses Leitner boxes: "Got it" brings a card back after 1, 3, 7, 14, then 30 local calendar days, and "Not yet" makes it due again. "Learned" means box 2 or higher (remembered on 2 different days in a row). The page shows real counts only: due today, learning, learned, not started. |
| Storage | `LearnerState.terms` is an **optional** field, saved in IndexedDB with every answer. It is included in backups (the restore dialog shows "N AI terms practised") and cleared by Reset. Because it is optional, older states and backups load unchanged and their sha256 still verifies (unit-tested). If someone rolls back to an older app version, it silently drops the field. |
| Export | `/ai-terms.md` (static Markdown), a "Copy all as Markdown" button, `npm run terms:md` → `/workspace/pytutor/AI-TERMS.md`. |
| Nav fit | With 9 top-nav links, labels wrapped at 960 px. They now stay on one line (`nowrap`, tighter gap from 960 to 1140 px), measured at 960, 1024, 1141 and 1280 px. |

### Check results

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| ESLint | 0 errors, the same 7 pre-existing advisory warnings |
| `next build` | Success, 0 warnings (21 routes plus the proxy, counted the same way as before) |
| `npm audit` (all and `--omit=dev`) | 0 vulnerabilities |
| Vitest | **119/119** passed in 10 files (100 before, plus 19 new: `glossary.test.ts` 11, `terms.test.ts` 8). The glossary tests cover: every field present, 1–2 sentence definitions, a one-sentence "why", no duplicate ids, names or alias clashes, every related term exists, required terms present. **Every snippet is parsed by real CPython (Pyodide)**, and 15 self-contained snippets are run to check their printed output. Search and Markdown are also covered, and the Ask Grok link stays prefilled and ≤ 4 KB for all 90 terms. The scheduling tests cover boxes and intervals, local-midnight and DST handling, lapses, stats that ignore unknown ids, session order, backup round trip, reset, old-backup checksum and invalid data. |
| Full local Playwright (4 profiles, `next start` build, no BASE_URL) | **207 passed, 0 failed, 25 skipped** in 24.1 min. The 23 earlier skips are live-only or screenshot specs; the 2 new ones are Ask Grok on Pixel 7 and Yoga, where that test is limited to desktop and S25 FE. It includes `ai-terms.spec.ts`: browse, search, filter, detail, Ask Grok; a practice session with a second look and persistence after reload; next-day scheduling using a fixed browser clock; backup, reset and restore; axe in light and dark on the list, the filtered list, detail, a code page, the practice card and the revealed card; and keyboard-only grading. |
| Live Playwright (`BASE_URL=https://python-ai-tutor-pi.vercel.app`, desktop + S25 FE) | `ai-terms.spec.ts` **12/12** and `edge.spec.ts` **16/16** passed |
| Live walkthrough at 412×915 | Screenshots in `/workspace/pytutor/screenshots/ai-terms/`: `01-list.png`, `02-detail-kv-cache.png` (plus `02b-…-full.png`), `03-practice-card.png`, `04-practice-revealed.png` |

### Known limits of this feature

1. **The content was written and reviewed by an AI, not by a human expert, and was not cross-checked against the web.** All 53
   snippets were syntax-checked, 44 self-contained ones were run in CPython, the tiktoken ones were run with tiktoken installed, and claims were kept conservative, with provider-specific details marked "for example". NJ
   should still treat it as study notes. Ask Grok's "check this definition" step is there for cross-checking.
2. There is no daily cap on new cards. Several sessions in one day can create a large review pile a few days later.
3. Practice progress is per device, like all progress. Moving it to another device needs a backup and restore.
4. The Galaxy S25 FE was emulated in Playwright. No physical phone was used.

## Addendum: AI Terms revision pass (Sep 28, 2026, 11:27 PM CT)

An outside model reviewed the glossary, and NJ approved a revision pass. Claims about the state of AI in 2026 are worded cautiously ("often", "many providers"), because they have not been independently verified.

| Item | Result |
|---|---|
| Revised terms | Benchmark, Transformer, Context window, Max tokens, Attention, RLHF, Parameters, Agent, Tokenizer (plus a code comment in Token), Knowledge cutoff, Chain of thought, Guardrails. Cache gained "prompt caching" as a search keyword. KV cache gained a Transformer link. |
| New terms | Reasoning model (How models work), Pass@k and Over-refusal (Evaluation and safety). Related links are wired both ways, and a unit test checks this. |
| Count | **93 terms**: How models work 20, Prompts and outputs 15, Evaluation and safety 26, APIs and systems 16, Code and data basics 16. 55 terms have a Python snippet. |
| Snippet checks | Pass@k and Over-refusal snippets were run in CPython and Pyodide, and their output is checked by a test. `o200k_base` was confirmed to exist in tiktoken. |
| Checks | tsc 0 errors. ESLint 0 errors (the same 7 old warnings). `next build` OK. `npm audit` 0 vulnerabilities (all and prod). Vitest 120/120. |
| Local Playwright | All 4 profiles, no BASE_URL: 207 passed, 0 failed, 29 skipped (236 tests, 23.5 min). |
| Deploy | Commit `d94b9dc`, `dpl_3DG6dPbECj4KeQhNKbZpy9HjWWZB`, Ready at 11:23 PM CT. |
| Live checks | AI Terms tests (desktop + s25fe) 12 passed, 2 skipped. Axe found 0 serious or critical issues and no horizontal overflow at 412 px on the new and changed term pages. `/api/health` shows `tutor:false`. The live `/ai-terms.md` matches `AI-TERMS.md` exactly, apart from the file's final newline. Screenshots were refreshed. |
| Unchanged | Lessons and curriculum (empty diff against `892d9a0`). The Kimi tutor stays off. |
| Gaps | "Prompt caching" has no term of its own. It is covered in the KV cache example and as a search keyword on KV cache and Cache. The benchmark names and reasoning-model billing notes are cautious summaries, not checked against current provider docs. |

## Addendum: Offline support (Oct 28, 2026, CT)

| Item | Result |
|---|---|
| How it works | A hand-written service worker, `/sw.js`, is generated at build time by `src/app/sw.js/route.ts`. It registers on the first visit. After about 2.5 s online, it downloads everything into Cache Storage `pyl3arn-<build>`: 151 pages (13 core routes, 30 lessons, 15 project pages, 93 AI Terms pages), every `/_next/static` JS, CSS and font file those pages reference (including fonts referenced from CSS), the self-hosted Pyodide 314.0.7 runtime (`pyodide.mjs`, `pyodide.asm.mjs`, `.wasm`, `python_stdlib.zip`, lock file), the runner worker, the `/py` practice modules, the manifest, icons and `/ai-terms.md`. A completion marker is written only when all files downloaded successfully. |
| Size | 192 entries, **about 24 MB** (about 13 MB of that is Pyodide). |
| Strategies | Pages use network first with an 8 s timeout, then the cached copy. `/_next/static`, `/pyodide`, `/icons` and `/brand` use cache first. The worker script, `/py` and the manifest use network first, then the cache. `/api/*` always goes to the network. Offline client-side (RSC) navigations fail and Next falls back to a full page load, which is served from the cache. |
| Updates | The cache name changes with every build. On activate, the new build deletes the old `pyl3arn-*` caches. Immutable files (`/_next/static`, `/pyodide`) are copied from the old cache instead of downloaded again. |
| UI | There is a small status pill. It shows "Offline" or "Offline · saved copy" while there's no connection, and "Ready for offline" for 6 s once per build. Without a connection, the AI tutor shows: "You're offline. The AI tutor needs an internet connection…". Ask Grok copies the prompt without opening grok.com and says it's offline. Colours, design and content are unchanged (empty diff for `content/` and `globals.css`). |
| Tests | Vitest 120/120. Full local Playwright (4 profiles): **211 passed, 0 failed, 29 skipped** (23.7 min). The new `offline.spec.ts` passed 4/4 locally and 2/2 live (desktop + S25 FE). It covers onboarding online, waiting for "ready", going offline, reloading, 3 lessons, an offline nav click, running Python, passing an exercise plus the mastery check, the tutor and Ask Grok offline messages, a term page, practice, a project page, review, and "1 of 30 lessons completed" after an offline reload. Live `edge` + `ai-terms` specs: 28 passed, 2 skipped. |
| Deploy | Commit `7dabd75`, `dpl_6N2WQG7PZnY4rdLVWpHaLviKDA7C`, aliased to https://python-ai-tutor-pi.vercel.app. `/api/health` shows `tutor:false`. |
| Limits | The first online visit must finish the about 24 MB download, which takes a few seconds on Wi-Fi. Browsers can evict the cache under storage pressure; iOS Safari evicts after about 7 days of non-use unless the app is added to the Home Screen. Offline mode only works in the browser or profile where the app was opened online. The S25 FE was emulated in Playwright, not tested on the physical phone. |
