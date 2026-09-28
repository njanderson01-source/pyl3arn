import { describe, it, expect } from "vitest";
import { glossary } from "@content/glossary";
import { emptyState, migrateState, type LearnerState } from "@/lib/learner/types";
import { makeBackup, parseBackup } from "@/lib/learner/backup";
import { resetProgress } from "@/lib/learner/engine";
import { nextCard, gradeTerm, buildSession, termStats, isDueToday, addLocalDays, startOfLocalDay, termStatus, TERM_INTERVAL_DAYS, SESSION_SIZE } from "@/lib/learner/terms";

const DAY = 86_400_000;
// A fixed local time: 2026-03-10 21:30 (evening, so "tomorrow" is 2.5 h away).
const T0 = new Date(2026, 2, 10, 21, 30).getTime();

describe("AI Terms spaced repetition", () => {
  it("'Got it' climbs the boxes: due 1, 3, 7, 14, 30 days later at local midnight", () => {
    let card = nextCard(undefined, "got", T0);
    expect(card).toMatchObject({ box: 1, reviews: 1, lapses: 0, lastReviewedAt: T0 });
    expect(card.dueAt).toBe(new Date(2026, 2, 11).getTime()); // tomorrow 00:00, not 24 h later
    let now = T0;
    for (const box of [2, 3, 4, 5]) {
      now = card.dueAt + 9 * 3600_000;
      card = nextCard(card, "got", now);
      expect(card.box).toBe(box);
      expect(card.dueAt).toBe(addLocalDays(now, TERM_INTERVAL_DAYS[box]));
    }
    card = nextCard(card, "got", card.dueAt);
    expect(card.box).toBe(5); // capped
  });

  it("'Not yet' resets to box 0, due right away, and counts a lapse", () => {
    const learned = { box: 3, dueAt: T0, reviews: 4, lapses: 0, lastReviewedAt: T0 - DAY };
    const missed = nextCard(learned, "not", T0);
    expect(missed).toEqual({ box: 0, dueAt: T0, reviews: 5, lapses: 1, lastReviewedAt: T0 });
    expect(isDueToday(missed, T0)).toBe(true);
    // Second look in the same session: getting it moves it to box 1, due tomorrow.
    const relearned = nextCard(missed, "got", T0 + 60_000);
    expect(relearned.box).toBe(1);
    expect(relearned.dueAt).toBe(addLocalDays(T0, 1));
  });

  it("local-day maths is DST-safe (always lands on local midnight)", () => {
    for (const d of [new Date(2026, 2, 7, 23, 0), new Date(2026, 9, 31, 23, 0)]) { // around US DST changes
      const next = new Date(addLocalDays(d.getTime(), 1));
      expect([next.getHours(), next.getMinutes()]).toEqual([0, 0]);
      expect(next.getDate()).toBe(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getDate());
    }
    expect(startOfLocalDay(T0)).toBe(new Date(2026, 2, 10).getTime());
  });

  it("stats are real counts: due today, learning, learned, new; unknown ids ignored", () => {
    const s = emptyState(T0);
    let st = termStats(s, glossary, T0);
    expect(st).toMatchObject({ total: glossary.length, dueToday: 0, learning: 0, learned: 0, new: glossary.length, practised: 0, nextDueAt: null });
    gradeTerm(s, "kv-cache", "got", T0);       // box 1, due tomorrow
    gradeTerm(s, "top-p", "not", T0);          // box 0, due now
    s.terms!["inference"] = { box: 2, dueAt: T0 + 5 * DAY, reviews: 2, lapses: 0, lastReviewedAt: T0 };
    s.terms!["removed-term"] = { box: 5, dueAt: T0, reviews: 9, lapses: 0, lastReviewedAt: T0 };
    st = termStats(s, glossary, T0);
    expect(st).toMatchObject({ dueToday: 1, learning: 2, learned: 1, new: glossary.length - 3, practised: 3 });
    expect(st.nextDueAt).toBe(addLocalDays(T0, 1));
    // The next day, the "got" card is due as well.
    expect(termStats(s, glossary, addLocalDays(T0, 1) + 3600_000).dueToday).toBe(2);
    expect(termStatus(undefined)).toBe("new");
    expect(termStatus(s.terms!["inference"])).toBe("learned");
  });

  it("sessions: ~10 cards, due cards first (most overdue first), then new terms round-robin across categories", () => {
    const s = emptyState(T0);
    const first = buildSession(s, glossary, T0);
    expect(first).toHaveLength(SESSION_SIZE);
    expect(new Set(first).size).toBe(SESSION_SIZE);
    const cats = first.slice(0, 5).map((id) => glossary.find((t) => t.id === id)!.category);
    expect(new Set(cats).size).toBe(5); // one from each category first
    s.terms = {
      "rag": { box: 0, dueAt: T0 - 3 * DAY, reviews: 1, lapses: 1, lastReviewedAt: T0 - 3 * DAY },
      "json": { box: 1, dueAt: T0 - DAY, reviews: 1, lapses: 0, lastReviewedAt: T0 - 2 * DAY },
      "eval": { box: 2, dueAt: T0 + 3 * DAY, reviews: 2, lapses: 0, lastReviewedAt: T0 },
    };
    const next = buildSession(s, glossary, T0);
    expect(next.slice(0, 2)).toEqual(["rag", "json"]);
    expect(next).not.toContain("eval");
    expect(next).toHaveLength(SESSION_SIZE);
    // Everything started and nothing due → empty session.
    const done = emptyState(T0);
    done.terms = Object.fromEntries(glossary.map((t) => [t.id, { box: 2, dueAt: T0 + 2 * DAY, reviews: 2, lapses: 0, lastReviewedAt: T0 }]));
    expect(buildSession(done, glossary, T0)).toEqual([]);
  });

  it("is stored in the learner state, survives backup/restore, and is cleared by reset", async () => {
    const s = emptyState(T0);
    gradeTerm(s, "kv-cache", "got", T0);
    gradeTerm(s, "parse", "not", T0);
    const restored = await parseBackup(JSON.stringify(await makeBackup(s)));
    expect(restored.state.terms).toEqual(s.terms);
    expect(restored.summary.termsPractised).toBe(2);
    const reset = structuredClone(s) as LearnerState;
    resetProgress(reset);
    expect(reset.terms).toBeUndefined();
  });

  it("older states and backups without AI Terms data still load, and their checksum still verifies", async () => {
    const old = emptyState(T0);
    expect("terms" in old).toBe(false);
    const backup = await makeBackup(old); // what the previous app version produced (no "terms" key)
    expect(JSON.stringify(backup.state)).not.toContain('"terms"');
    const parsed = await parseBackup(JSON.stringify(backup));
    expect(parsed.state.terms).toBeUndefined();
    expect(termStats(parsed.state, glossary, T0).new).toBe(glossary.length);
  });

  it("rejects invalid flashcard data", () => {
    const bad = { ...emptyState(T0), terms: { "kv-cache": { box: 9, dueAt: T0, reviews: 1, lapses: 0, lastReviewedAt: T0 } } };
    expect(() => migrateState(bad)).toThrow(/terms/);
    const neg = { ...emptyState(T0), terms: { "kv-cache": { box: 1, dueAt: -5, reviews: 1, lapses: 0, lastReviewedAt: T0 } } };
    expect(() => migrateState(neg)).toThrow();
  });
});
