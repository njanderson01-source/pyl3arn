# PYL3ARN

A browser Python tutor for learning the language well enough to read, run, and check small programs used in AI evaluation work.

## Why I built it

I am learning AI evaluation and human-AI interaction by building real tools. I wanted a place to practise Python myself, with real execution, honest error messages, and exercises that check behaviour rather than a screenshot of code. PYL3ARN is that learning project.

## What it does

- Runs **real CPython** in the browser with Pyodide (WebAssembly). Learner code runs in a Web Worker, not on a server.
- Teaches a 30-lesson path in 7 stages, from a first `print()` through files, JSON, APIs, and small AI-workflow scripts.
- Each lesson follows a practice loop: learn, predict, run, inspect, modify, debug, explain, apply.
- Grades exercises, debugging drills, review items, and project milestones with automated tests. Hints unlock in order; the full solution stays gated.
- Includes 7 projects (text analyzer, file organizer, JSON processor, API client, automation utility, AI-output analyzer, evaluation utility).
- Tracks mastery and review locally. Progress lives in the browser (IndexedDB, with backups). There are no accounts and no server database.
- Offers an optional diagnostic, a free-form Code Lab, a debug gym, and a 93-term **AI Terms** glossary with flashcard practice.
- Works offline after the first full visit, once the service worker has cached the app and the Pyodide runtime.
- Has an **optional AI tutor**. It stays off unless the operator configures a model provider and a private access code. On the public demo, `/api/health` reports `"tutor": false` because no provider is configured. The lesson panel still shows the access-code gate, and Ask Grok remains available. Lessons, hints, tests, and projects still work without the tutor.
- Has an **Ask Grok** button that copies a tutoring prompt and opens [grok.com](https://grok.com) in the learner's own account. That handoff is separate from the in-app tutor. The app does not call Grok unless a gateway provider is configured on the server.

## Live demo

[https://python-ai-tutor-pi.vercel.app](https://python-ai-tutor-pi.vercel.app)

On the public demo the in-app tutor is off (`"tutor": false` on `/api/health`; no Moonshot, Kimi, or gateway provider is configured). The tutor panel still asks for an access code. Ask Grok still works as a prompt handoff.

![PYL3ARN landing page](screenshots/pyl3arn/header-desktop.png)

## Run locally

Requirements: Node **22.5+**.

```bash
cd app
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Production mode:

```bash
npm run build && npm start
```

Without AI credentials the tutor shows an unavailable state. Everything else still works. Optional tutor settings are listed in `app/.env.example`.

Developer notes, architecture, and tutor configuration live in [`app/README.md`](app/README.md).

## Tech stack

- Next.js 16, React 19, TypeScript
- Pyodide 314 (CPython in WebAssembly)
- CodeMirror 6 for the editor
- Zod for content and request validation
- Vitest and Playwright for tests
- Optional server-side tutor providers: Moonshot / Kimi, Vercel AI Gateway (default gateway models include `spacexai/grok-4.1-fast-non-reasoning` and `google/gemini-2.5-flash-lite`), and a Kimi Code fallback that is not in the default order

Fonts: Inter and Inter Tight (SIL Open Font License 1.1, served by `next/font`) and Geist Mono (SIL OFL 1.1, via the `geist` package).

## Project status

Working learning MVP. The curriculum, runner, grading, local progress, AI Terms, and offline cache are in place. The in-app tutor is optional and is off on the public demo. This is a personal learning project, not a classroom product.

## Verification

From `app/`:

```bash
npm run typecheck
npm run lint
npm test
CONTENT_STRICT=1 npm run test:content
npm run build
npx playwright install chrome
npm run build && npm run test:e2e
```

On this pass: `tsc --noEmit` reported 0 errors; ESLint reported 0 errors and 8 pre-existing advisory warnings; Vitest passed 120/120 after a production build (3 build-secret tests skip until `.next` exists); `CONTENT_STRICT=1 npm run test:content` passed 12/12; `next build` succeeded; Playwright passed 211, skipped 29 live-only or on-demand screenshot tests, and failed 0.

## How it was built

Built by NJ Anderson with Alpha1, an AI agent on the Grok Bot platform, plus Cursor coding agents. NJ scoped, directed, tested, and reviewed the work.

## License

MIT. See [LICENSE](LICENSE). Fonts remain under the SIL Open Font License 1.1.
