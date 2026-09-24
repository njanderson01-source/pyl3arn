/**
 * Pure mastery model. Levels:
 * 0 not introduced · 1 introduced · 2 practiced · 3 developing · 4 proficient · 5 mastered
 * Mastery is only ever derived from recorded evidence on the server, never set directly by the client.
 */
export const LEVELS = ["Not introduced", "Introduced", "Practiced", "Developing", "Proficient", "Mastered"] as const;

export interface AttemptEvidence {
  itemId: string;
  kind: string; // exercise | drill | milestone | review | check
  passed: boolean;
  hintsUsed: number;
  solutionViewed: boolean;
  createdAt: number;
}

export interface MasteryInput {
  lessonStarted: boolean;
  attempts: AttemptEvidence[]; // any order
  /** Timestamps when a solution was revealed for an item teaching this concept. */
  reveals?: number[];
  now: number;
}

export interface MasteryResult {
  level: number;
  needsReview: boolean;
  evidence: {
    attempts: number;
    passes: number;
    independentItems: number;
    cleanItems: number;
    checkPassed: boolean;
    recentRate: number;
    spacedPass: boolean;
    noHintKinds: number;
    reasons: string[];
  };
}

const DAY = 86400000;

export function computeMastery({ lessonStarted, attempts, reveals = [], now }: MasteryInput): MasteryResult {
  const sorted = [...attempts].sort((a, b) => a.createdAt - b.createdAt);
  const practice = sorted.filter((a) => a.kind !== "check");
  const checkPassed = sorted.some((a) => a.kind === "check" && a.passed);
  const passes = practice.filter((a) => a.passed);
  const independent = passes.filter((a) => !a.solutionViewed);
  const clean = independent.filter((a) => a.hintsUsed <= 1);
  const cleanItems = new Set(clean.map((a) => a.itemId));
  const independentItems = new Set(independent.map((a) => a.itemId));
  const recent = practice.slice(-6);
  const recentRate = recent.length ? recent.filter((a) => a.passed).length / recent.length : 0;
  const firstClean = clean[0]?.createdAt;
  const spacedPass = firstClean !== undefined && clean.some((a) => a.kind === "review" && a.createdAt - firstClean >= DAY);
  const noHintKinds = new Set(independent.filter((a) => a.hintsUsed === 0).map((a) => a.kind)).size;
  const reasons: string[] = [];

  let level = 0;
  if (lessonStarted || sorted.length) level = 1;
  if (practice.length) level = 2;
  if (independentItems.size >= 1) level = 3;
  const proficient = cleanItems.size >= 2 && checkPassed && recentRate >= 0.5;
  if (level === 3 && proficient) level = 4;
  if (level === 4 && cleanItems.size >= 3 && spacedPass && noHintKinds >= 2) level = 5;

  if (level === 3) {
    if (cleanItems.size < 2) reasons.push("Pass 2 different items with at most 1 hint.");
    if (!checkPassed) reasons.push("Pass the lesson's mastery check.");
    if (recentRate < 0.5) reasons.push("Get more of your recent attempts passing.");
  }
  if (level === 4) {
    if (cleanItems.size < 3) reasons.push("Pass a third item cleanly.");
    if (!spacedPass) reasons.push("Pass a review at least a day after you first learned it.");
    if (noHintKinds < 2) reasons.push("Pass two kinds of practice (e.g. exercise and drill) without hints.");
  }

  // Needs review: recent struggle, or a revealed solution not yet followed by an independent clean pass.
  const last3 = practice.slice(-3);
  const struggling = last3.length === 3 && last3.every((a) => !a.passed);
  const revealTimes = [...reveals, ...practice.filter((a) => a.solutionViewed).map((a) => a.createdAt)];
  const lastReveal = revealTimes.length ? Math.max(...revealTimes) : null;
  const recoveredAfterReveal = lastReveal === null ? true : clean.some((a) => a.createdAt > lastReveal);
  const needsReview = struggling || !recoveredAfterReveal;
  void now;

  return {
    level,
    needsReview,
    evidence: {
      attempts: practice.length, passes: passes.length, independentItems: independentItems.size,
      cleanItems: cleanItems.size, checkPassed, recentRate: Math.round(recentRate * 100) / 100,
      spacedPass, noHintKinds, reasons,
    },
  };
}

export const REVIEW_INTERVALS = [1, 3, 7, 14];
export function nextInterval(streak: number) {
  return REVIEW_INTERVALS[Math.min(streak, REVIEW_INTERVALS.length - 1)];
}
