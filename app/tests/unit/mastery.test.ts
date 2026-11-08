import { describe, it, expect } from "vitest";
import { computeMastery, nextInterval, type AttemptEvidence } from "@/lib/learner/mastery";

const DAY = 86400000;
const a = (o: Partial<AttemptEvidence>): AttemptEvidence => ({ itemId: "x", kind: "exercise", passed: true, hintsUsed: 0, solutionViewed: false, createdAt: 0, ...o });

describe("computeMastery", () => {
  it("0 → not introduced, 1 → lesson started", () => {
    expect(computeMastery({ lessonStarted: false, attempts: [], now: 0 }).level).toBe(0);
    expect(computeMastery({ lessonStarted: true, attempts: [], now: 0 }).level).toBe(1);
  });
  it("2 → practiced after any attempt, even failing", () => {
    expect(computeMastery({ lessonStarted: true, attempts: [a({ passed: false })], now: 0 }).level).toBe(2);
  });
  it("3 → developing after an independent pass; a pass after viewing the solution does not count", () => {
    expect(computeMastery({ lessonStarted: true, attempts: [a({ solutionViewed: true })], now: 0 }).level).toBe(2);
    expect(computeMastery({ lessonStarted: true, attempts: [a({ hintsUsed: 3 })], now: 0 }).level).toBe(3);
  });
  it("4 → proficient needs 2 clean items + mastery check + recent success", () => {
    const base = [a({ itemId: "e1", createdAt: 1 }), a({ itemId: "d1", kind: "drill", createdAt: 2 })];
    expect(computeMastery({ lessonStarted: true, attempts: base, now: 3 }).level).toBe(3);
    const withCheck = [...base, a({ itemId: "check:l", kind: "check", createdAt: 3 })];
    expect(computeMastery({ lessonStarted: true, attempts: withCheck, now: 4 }).level).toBe(4);
    // Two passes with 2+ hints are not "clean"
    const hinted = [a({ itemId: "e1", hintsUsed: 2 }), a({ itemId: "d1", hintsUsed: 2 }), a({ itemId: "check:l", kind: "check" })];
    expect(computeMastery({ lessonStarted: true, attempts: hinted, now: 4 }).level).toBe(3);
    // Same item twice doesn't count as two items
    const same = [a({ itemId: "e1" }), a({ itemId: "e1", createdAt: 1 }), a({ itemId: "check:l", kind: "check" })];
    expect(computeMastery({ lessonStarted: true, attempts: same, now: 4 }).level).toBe(3);
  });
  it("5 → mastered needs a spaced review pass ≥1 day later and hint-free passes in 2 kinds", () => {
    const attempts = [
      a({ itemId: "e1", createdAt: 0 }), a({ itemId: "d1", kind: "drill", createdAt: 1 }), a({ itemId: "check:l", kind: "check", createdAt: 2 }),
      a({ itemId: "rv", kind: "review", createdAt: DAY / 2 }),
    ];
    const r1 = computeMastery({ lessonStarted: true, attempts, now: DAY });
    expect(r1.level).toBe(4);
    expect(r1.evidence.reasons.join(" ")).toMatch(/a day after/);
    const r2 = computeMastery({ lessonStarted: true, attempts: [...attempts, a({ itemId: "rv", kind: "review", createdAt: 2 * DAY })], now: 2 * DAY });
    expect(r2.level).toBe(5);
  });
  it("needsReview after 3 straight failures, cleared by a later pass", () => {
    const fails = [1, 2, 3].map((t) => a({ passed: false, createdAt: t }));
    expect(computeMastery({ lessonStarted: true, attempts: fails, now: 4 }).needsReview).toBe(true);
    expect(computeMastery({ lessonStarted: true, attempts: [...fails, a({ createdAt: 5 })], now: 6 }).needsReview).toBe(false);
  });
  it("needsReview after revealing a solution until an independent clean pass", () => {
    expect(computeMastery({ lessonStarted: true, attempts: [a({ passed: false, createdAt: 1 })], reveals: [2], now: 3 }).needsReview).toBe(true);
    expect(computeMastery({ lessonStarted: true, attempts: [a({ passed: false, createdAt: 1 }), a({ itemId: "other", createdAt: 5 })], reveals: [2], now: 6 }).needsReview).toBe(false);
  });
  it("review intervals grow 1 → 3 → 7 → 14 days", () => {
    expect([0, 1, 2, 3, 9].map(nextInterval)).toEqual([1, 3, 7, 14, 14]);
  });
});
