/**
 * AI Terms flashcards: pure spaced-repetition rules (Leitner boxes). No UI, no storage; the state lives in
 * LearnerState.terms (IndexedDB + backups) and is changed only through gradeTerm() via repo.mutate().
 *
 * - "Got it" moves a card up one box; it comes back after 1, 3, 7, 14, then 30 days (box 1–5), on a calendar-day
 *   basis in the learner's local time (due from midnight), so a card learned at 11 pm is due tomorrow, not in 24 h.
 * - "Not yet" puts it back in box 0: due again right away (next session). In a session, missed cards get one
 *   second look at the end; getting it then moves it to box 1 (due tomorrow).
 * - "Learned" = box 2 or higher, i.e. remembered on at least two different days in a row.
 */
import type { LearnerState, TermCard } from "./types";

export type TermGrade = "got" | "not";
export const TERM_INTERVAL_DAYS = [0, 1, 3, 7, 14, 30] as const;
export const MAX_BOX = 5;
export const LEARNED_BOX = 2;
export const SESSION_SIZE = 10;

export function startOfLocalDay(t: number) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
/** Adds calendar days in local time (DST-safe: always lands on local midnight). */
export function addLocalDays(t: number, days: number) { const d = new Date(startOfLocalDay(t)); d.setDate(d.getDate() + days); return d.getTime(); }

export function nextCard(card: TermCard | undefined, grade: TermGrade, now: number): TermCard {
  const reviews = (card?.reviews ?? 0) + 1;
  const lapses = card?.lapses ?? 0;
  if (grade === "not") return { box: 0, dueAt: now, reviews, lapses: lapses + 1, lastReviewedAt: now };
  const box = Math.min((card?.box ?? 0) + 1, MAX_BOX);
  return { box, dueAt: addLocalDays(now, TERM_INTERVAL_DAYS[box]), reviews, lapses, lastReviewedAt: now };
}

/** Records one flashcard answer. */
export function gradeTerm(s: LearnerState, termId: string, grade: TermGrade, now = Date.now()) {
  const cards = (s.terms ??= {});
  cards[termId] = nextCard(Object.hasOwn(cards, termId) ? cards[termId] : undefined, grade, now);
  return cards[termId];
}

/** Due today = due any time before tomorrow's local midnight (includes overdue and just-missed cards). */
export function isDueToday(card: TermCard, now: number) { return card.dueAt < addLocalDays(now, 1); }

export type TermStatus = "new" | "learning" | "learned";
export function termStatus(card: TermCard | undefined): TermStatus { return !card ? "new" : card.box >= LEARNED_BOX ? "learned" : "learning"; }

interface Term { id: string; category: string }

/** Real counts only, for terms that exist in the glossary (cards for removed terms are ignored). */
export function termStats(s: LearnerState, glossary: Term[], now = Date.now()) {
  const cards = s.terms ?? {};
  let dueToday = 0, learned = 0, learning = 0, fresh = 0;
  let nextDueAt: number | null = null;
  for (const t of glossary) {
    const c = Object.hasOwn(cards, t.id) ? cards[t.id] : undefined;
    if (!c) { fresh++; continue; }
    if (c.box >= LEARNED_BOX) learned++; else learning++;
    if (isDueToday(c, now)) dueToday++;
    else if (nextDueAt === null || c.dueAt < nextDueAt) nextDueAt = c.dueAt;
  }
  return { total: glossary.length, dueToday, learned, learning, new: fresh, practised: learned + learning, nextDueAt };
}

/**
 * Picks the cards for one short session: due cards first (most overdue first, then lowest box), then new terms
 * round-robin across categories in glossary order, up to `size`.
 */
export function buildSession(s: LearnerState, glossary: Term[], now = Date.now(), size = SESSION_SIZE): string[] {
  const cards = s.terms ?? {};
  const has = (id: string) => Object.hasOwn(cards, id);
  const due = glossary.filter((t) => has(t.id) && isDueToday(cards[t.id], now))
    .sort((a, b) => cards[a.id].dueAt - cards[b.id].dueAt || cards[a.id].box - cards[b.id].box)
    .map((t) => t.id);
  const picked = due.slice(0, size);
  if (picked.length < size) {
    const byCat = new Map<string, string[]>();
    for (const t of glossary) if (!has(t.id)) byCat.set(t.category, [...(byCat.get(t.category) ?? []), t.id]);
    const queues = [...byCat.values()];
    while (picked.length < size && queues.some((q) => q.length)) {
      for (const q of queues) { if (picked.length < size && q.length) picked.push(q.shift()!); }
    }
  }
  return picked;
}
