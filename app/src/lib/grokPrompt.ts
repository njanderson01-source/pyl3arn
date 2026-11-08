import { LEVELS } from "@/lib/learner/mastery";
import type { Catalog } from "@/lib/learner/catalog";
import type { LearnerState } from "@/lib/learner/types";
import { tutorLearnerContext } from "@/lib/learner/engine";

/**
 * "Ask Grok" handoff: builds a self-contained tutoring prompt from the same context the in-app tutor gets,
 * so the learner can continue on grok.com (their own account) when the in-app tutor is locked or unavailable.
 * Built only from curriculum content + this device's learner data. It never includes the access code, the
 * device token, or any server secret (none of those are inputs here), and a final pass redacts anything
 * token-shaped just in case it was pasted into the code.
 */
export interface GrokTask { title?: string; instructions?: string; tests?: { id: string; name: string }[] }
export interface GrokSnapshot { code?: string; output?: string; error?: string }

/** grok.com shows "Send this message?" for ?q= links; URLs above ~4 KB were rejected (403) in testing. */
export const GROK_MAX_URL = 4000;
export const GROK_HOME = "https://grok.com/";

const clip = (s: string | undefined, n: number) => (s ? (s.length > n ? s.slice(0, n) + "\n…[truncated]" : s) : "");
const fence = (lang: string, s: string) => "```" + lang + "\n" + s.replace(/```/g, "ʼʼʼ") + "\n```";

export function redactSecrets(text: string, extra: (string | null | undefined)[] = []) {
  let out = text.replace(/\bv1\.\d{6,12}\.[A-Za-z0-9_-]{43}\b/g, "[redacted]").replace(/\b(sk|pk)-[A-Za-z0-9_-]{20,}\b/g, "[redacted]");
  for (const s of extra) if (s && s.length >= 8) out = out.split(s).join("[redacted]");
  return out;
}

export function buildGrokPrompt(opts: {
  state: LearnerState; catalog: Catalog; itemId?: string; lessonId?: string; task?: GrokTask; snap: GrokSnapshot; compact?: boolean;
}) {
  const { state, catalog: cat, itemId, task, snap, compact } = opts;
  const item = itemId ? cat.items[itemId] : undefined;
  const lessonId = opts.lessonId ?? item?.lessonId ?? undefined;
  const lessonIdx = lessonId ? cat.lessons.findIndex((l) => l.id === lessonId) : -1;
  const lesson = lessonIdx >= 0 ? cat.lessons[lessonIdx] : undefined;
  const project = item?.projectId ? cat.projects.find((p) => p.id === item.projectId) : undefined;
  const ctx = tutorLearnerContext(state, cat, itemId, lessonId);
  const conceptTitle = (id: string | null) => (id ? cat.concepts.find((c) => c.id === id)?.title ?? id : "general");
  const testName = (id: string) => task?.tests?.find((t) => t.id === id)?.name ?? id;
  const attemptsTotal = item ? state.attempts.filter((a) => a.itemId === item.id).length : 0;
  const n = compact ? { instr: 700, code: 1400, out: 400, err: 700 } : { instr: 2500, code: 5000, out: 1500, err: 2500 };

  const lines: string[] = [];
  lines.push("You are my patient, Socratic Python tutor. I'm a beginner learning Python for AI work, using a learning app.");
  lines.push("How to help me:");
  lines.push("- Guide me with questions and small hints. Do NOT write the complete solution for me, even if I ask, until I've tried the hints.");
  lines.push("- Before explaining what code does, ask me to PREDICT the output or behaviour first, then check my prediction.");
  lines.push("- If there's a traceback, walk me through reading it: the error type, the line, and what Python was trying to do.");
  lines.push("- Keep it short and beginner-friendly. Tiny examples on DIFFERENT data are fine; one step at a time. End with a question for me.");
  lines.push("");
  lines.push("## Where I am");
  if (lesson) lines.push(`- Lesson ${lessonIdx + 1} of ${cat.lessons.length}: "${lesson.title}"`);
  if (project) lines.push(`- Project: "${project.title}"`);
  if (item || task?.title) lines.push(`- Task: ${task?.title ?? item?.title}${item ? ` (${item.kind})` : ""}`);
  const concepts = ctx.mastery.map((m) => `${conceptTitle(m.conceptId)}: ${LEVELS[m.level] ?? m.level}${m.needsReview ? " (needs review)" : ""}`);
  if (concepts.length) lines.push(`- Concepts and my current mastery: ${concepts.join("; ")}`);
  lines.push(`- Lessons completed so far: ${ctx.lessonsCompleted}`);
  if (task?.instructions) { lines.push(""); lines.push("## The task"); lines.push(clip(task.instructions, n.instr)); }
  if (task?.tests?.length && !compact) { lines.push(""); lines.push("Automated checks: " + task.tests.map((t) => t.name).join("; ")); }
  lines.push("");
  lines.push("## My progress on it");
  lines.push(`- Attempts so far: ${attemptsTotal}`);
  const last = ctx.attempts[0];
  if (last) lines.push(`- Last check: ${last.testsPassed}/${last.testsTotal} tests passed${last.errorType ? `, error ${last.errorType}` : ""}${last.failing.length ? `; failing: ${last.failing.map(testName).join("; ")}` : ""}`);
  lines.push(`- Hints I've already opened in the app: ${ctx.hintsUnlocked} of 3${ctx.solutionUnlocked ? " (I've also seen the solution)" : ""}`);
  if (ctx.mistakes.length) lines.push(`- Mistakes I make often: ${ctx.mistakes.map((m) => `${m.errorType} (${conceptTitle(m.conceptId)}, ×${m.count})`).join("; ")}`);
  if (snap.code?.trim()) { lines.push(""); lines.push("## My current code"); lines.push(fence("python", clip(snap.code, n.code))); }
  if (snap.output?.trim()) { lines.push(""); lines.push("## Output"); lines.push(fence("", clip(snap.output.slice(-n.out * 2), n.out))); }
  if (snap.error?.trim()) { lines.push(""); lines.push("## Error / traceback"); lines.push(fence("", clip(snap.error, n.err))); }
  lines.push("");
  lines.push(snap.error?.trim() ? "Please help me understand this error and figure out the fix myself." : "Please help me take the next step on this task.");
  return redactSecrets(lines.join("\n"));
}

/** Prefilled grok.com link when it fits (full prompt, else the compact one), otherwise plain grok.com. */
export function grokLink(full: string, compact: string) {
  for (const p of [full, compact]) {
    const url = `${GROK_HOME}?q=${encodeURIComponent(p)}`;
    if (url.length <= GROK_MAX_URL) return { url, prefilled: true, prefilledCompact: p !== full };
  }
  return { url: GROK_HOME, prefilled: false, prefilledCompact: false };
}

/** "Ask Grok" for an AI Terms card: asks for a deeper, beginner-level explanation and a check of the app's definition. */
export interface GrokTermInput { term: string; aliases: string[]; categoryTitle: string; definition: string; example: string; code?: string; whyEval: string; relatedTerms: string[] }
export function buildTermGrokPrompt(t: GrokTermInput, compact = false) {
  const lines: string[] = [];
  lines.push("I'm a career-changer and a beginner in AI and computer science. I'm studying AI vocabulary because I want to work as an AI systems evaluator. I learn best from plain English, worked examples and recall practice.");
  lines.push("");
  lines.push(`Please explain the term "${t.term}" in more depth:`);
  lines.push("1. Explain it simply, with an everyday analogy.");
  lines.push("2. Walk me through one concrete worked example (a short Python snippet if it helps).");
  lines.push("3. Tell me where it shows up in AI evaluation work.");
  lines.push("4. Check my study app's definition below. If anything is wrong, outdated or oversimplified, say so plainly.");
  lines.push("5. End with 2 short recall questions for me, and wait for my answers before revealing them.");
  lines.push("Keep it short and beginner-friendly.");
  lines.push("");
  lines.push(`## What my study app says (${t.categoryTitle})`);
  if (t.aliases.length && !compact) lines.push(`Also called: ${t.aliases.join(", ")}`);
  lines.push(`Definition: ${clip(t.definition, 600)}`);
  if (!compact) {
    lines.push(`Example: ${clip(t.example, 600)}`);
    if (t.code) lines.push(fence("python", clip(t.code, 1200)));
  }
  lines.push(`Why it matters for AI evaluation: ${clip(t.whyEval, 400)}`);
  if (t.relatedTerms.length) lines.push(`Related terms: ${t.relatedTerms.join(", ")}`);
  return redactSecrets(lines.join("\n"));
}
