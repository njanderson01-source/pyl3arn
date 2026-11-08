# SPEC v2 (from NJ, 2026-09-24 ~5pm CT) — supersedes SPEC.md where they differ
Key changes vs SPEC.md:
- $0 ongoing cost: no paid AI, no API keys, no paid DB, no paid execution service. Free tiers OK. If a feature can't work at $0: isolate, keep rest working, mark BLOCKED/PARTIAL.
- Don't add authentication merely for appearance for a personal app. Settings: only show account controls if auth exists. Persistence: choose simplest architecture that reliably preserves progress; don't rely solely on temporary component state.
- Curriculum additions: foundations include what programs are, statements, expressions, values, basic program flow; data handling includes structured data + validation; external systems include requests/responses/status codes/parsing API data; practical automation includes command-line workflows, data transformation, useful scripts; AI workflows include processing AI text, structured output, JSON validation, prompt/output datasets, evaluation utilities, comparing outputs, simple scoring. Not an ML/data-science course.
- Debugging drills also cover "incorrect data handling".
- Dashboard: current lesson, concepts needing review, active projects, exercise progress; empty states, no fake stats. Progress: avoid meaningless percentages.
- Review: vary problems, test transfer.
- Error states include persistence failure.
- AI tutor: must never be the only source of learning content; app fully useful without it; also "encourage prediction", "relevant curriculum context".
- Phase 12: create production build AND verify the deployed application (live URL).
- Final response must include: Architecture (framework, execution, persistence, AI, deployment), Cost (explicitly: paid AI? personal keys? paid infra? recurring learner costs?), Testing summary, Audit with COMPLETE/PARTIAL/BLOCKED/NOT IMPLEMENTED with reason + what's needed for each non-complete item, Known limitations, Deployed URL.
- Acceptance test: 20 steps (open, understand, start, complete lesson, open code, modify, execute, see real output, make error, see real error, understand/debug, complete exercise, automated validation, hint, use project, contextual tutoring if AI available, meaningful progress, leave, return, continue).
