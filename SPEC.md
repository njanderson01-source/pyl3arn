# Python for AI Tutor — Product Specification (source of truth, from the user NJ)

OBJECTIVE: A feature-complete, production-quality web application that teaches Python to a genuine beginner who wants to use Python as a practical tool for AI work. Learner goes from "I don't understand Python" to "I can read, modify, debug, explain, and build small Python programs and use Python for practical AI-related tasks." Build the actual application, not a mockup.

CORE LEARNING LOOP: LEARN, PREDICT, RUN, INSPECT, MODIFY, BREAK, DEBUG, EXPLAIN, APPLY, BUILD

CORE FEATURES (all must function):
1. Dashboard: current learning position, recommended next action, mastery/progress, recent activity, projects, review items.
2. Curriculum: coherent progressive curriculum with prerequisites: foundations, variables/data types, strings/numbers/booleans, operators, input/output, conditionals, loops, lists/tuples/dicts/sets, indexing/slicing, functions, parameters/arguments/returns, scope, modules/imports, exceptions, files and paths, CSV, JSON, APIs/HTTP, automation, Python for AI workflows. Not hundreds of shallow lessons.
3. Lessons: each major lesson has objective, why it matters, explanation, syntax, working example, reverse engineering of the example, prediction activity, experimentation/modification, independent exercise, debugging opportunity, explanation-back activity, mastery check.
4. Code Lab: editable code, syntax highlighting, line numbers, Run, Stop, output, errors/tracebacks, reset, starter code, save/autosave, exercise integration, project integration. Python must ACTUALLY execute; no simulation.
5. Safe execution: treat learner code as untrusted; timeout, resource limits, filesystem isolation, network restrictions, process isolation, cleanup; learner code cannot access app secrets or compromise app. If deployment env can't safely run arbitrary Python, architect around it honestly.
6. Exercises: instructions, starter code, editable, execution, automated tests, validation, feedback, hints, retries, solution reveal. Evaluate behavior, not exact implementation.
7. Hints: Hint 1 conceptual, Hint 2 more specific, Hint 3 approach/pseudocode, Solution = full solution + explanation. Never give answer immediately.
8. Debugging exercises: syntax errors, NameError, TypeError, IndexError, KeyError, ValueError, wrong conditions, wrong loops, wrong returns, wrong assumptions. Teach WHAT, WHY, WHERE, HOW to diagnose, HOW to fix, HOW to prevent.
9. Projects: progressively harder practical projects (text analyzer, file organizer, JSON processor, API client, automation utility, AI-output analyzer, basic AI evaluation utility). Must require learner decisions.
10. AI Tutor: integrated; given current lesson, exercise, learner code, output, traceback, previous attempts, hints used, mastery state, known weaknesses. Teaches/debugs rather than dumping solutions. Useful for basic questions.
11. Learner model persisted: lessons, concepts, exercises, attempts, failures, hints, projects, code, mastery, review items, recurring mistakes. Lesson completion != mastery.
12. Mastery per concept: Not Introduced, Introduced, Practiced, Developing, Proficient, Mastered. Based on demonstrated performance.
13. Review: targeted review when learner repeatedly struggles; new examples, not repeating the lesson.
14. Progress dashboard: current stage, mastered concepts, concepts needing review, exercise performance, project progress, recent activity, recommended next action. Avoid fake precision.
15. Persistence (not solely browser state): profile, lesson progress, attempts, code, projects, mastery, review, settings; survives refresh/return.
16. Onboarding: short; explains app and approach; no experience required; run first program quickly.
17. Optional beginner diagnostic.
18. Mobile first-class (user is on an Android phone): editor, output, lessons, exercises, tutor, navigation, progress usable on phone; not a shrunk desktop. Also tablet/desktop.
19. Accessibility: semantic HTML, keyboard nav, visible focus, labels, contrast, meaningful errors, screen-reader-friendly, not color-only.
20. Settings: theme, editor prefs, font size, progress reset with confirmation, account/session controls.
21. Error/loading/empty states for: execution failure, timeout, save failure, network failure, AI failure, validation failure, auth failure, unavailable services. No infinite loading.

ARCHITECTURE: separate UI, curriculum/content, exercises/tests, execution, learner state, persistence, projects, mastery/review, AI tutor, auth, deployment config. Curriculum editable without touching UI. Simplest reliable architecture; no fashionable deps.

SECURITY: all learner input/code untrusted. Never expose API keys, env secrets, DB creds to client or learner Python. Security must not depend on AI instructions.

TESTING: test the running app: loading, navigation, onboarding, lessons, editing, execution, syntax/runtime errors, exercise submission, automated tests, hints, debugging, progress, persistence, projects, AI tutor, settings, mobile layouts, security, production build, deployment. Unit/integration/e2e as appropriate.

PHASES: 1 inspect env/architecture; 2 shell+nav; 3 curriculum/content; 4 Code Lab + safe execution; 5 exercises/testing; 6 persistence + learner model; 7 projects; 8 AI tutor; 9 mastery/review/progress; 10 mobile/a11y/security; 11 full testing + bug fixing; 12 production build + deployment. After each: BUILD, RUN, TEST, FIX, RETEST. Don't advance with a broken critical subsystem. Don't over-polish UI while core is incomplete.

FINAL ACCEPTANCE: a brand-new user can open app, understand it, start learning, complete a lesson, open+modify code, execute, see output, make an error, understand/debug it, complete an exercise, get automated validation, request a hint, complete a project, use contextual AI tutoring, see meaningful progress, leave, return, continue from previous state. Then requirements audit per feature: COMPLETE / PARTIAL / BLOCKED / NOT IMPLEMENTED. Not ready to ship if anything critical is partial/blocked/mocked/untested.
