import { describe, it, expect } from "vitest";
import { catalog, lessons } from "@content/index";
import { emptyState, migrateState, STATE_VERSION, type LearnerState } from "@/lib/learner/types";
import * as E from "@/lib/learner/engine";
import { makeBackup, parseBackup, BackupError } from "@/lib/learner/backup";
import { LearnerRepository } from "@/lib/learner/repository";
import { MemoryBackend, StorageFailure } from "@/lib/learner/storage";

const lesson = lessons[0];
const ex = catalog.items[lesson.exercise.id];
const results = (pass: boolean) => ex.testIds.map((id, i) => ({ id, passed: pass || i > 0 }));
const attempt = (s: LearnerState, pass: boolean, errorType: string | null = null) =>
  E.recordAttempt(s, catalog, { itemId: ex.id, code: "print('x')", results: results(pass), errorType });

describe("engine", () => {
  it("gates hints progressively and the solution behind 3 hints + an attempt", () => {
    const s = emptyState();
    expect(E.canUnlock(s, ex.id, 2).ok).toBe(false);
    E.unlockHint(s, catalog, ex.id, 1);
    E.unlockHint(s, catalog, ex.id, 2);
    E.unlockHint(s, catalog, ex.id, 3);
    expect(E.canUnlock(s, ex.id, 4).ok).toBe(false);
    attempt(s, false);
    expect(E.canUnlock(s, ex.id, 4).ok).toBe(true);
  });

  it("records attempts, completes work and updates mastery; rejects mismatched results", () => {
    const s = emptyState();
    const r = attempt(s, true);
    expect(r.passed).toBe(true);
    expect(s.attempts).toHaveLength(1);
    expect(() => E.recordAttempt(s, catalog, { itemId: ex.id, code: "", results: [{ id: "nope", passed: true }], errorType: null })).toThrow(E.EngineError);
    expect(() => E.recordAttempt(s, catalog, { itemId: "unknown", code: "", results: [], errorType: null })).toThrow(E.EngineError);
  });

  it("schedules review after three failed attempts and tracks recurring mistakes", () => {
    const s = emptyState();
    attempt(s, false, "NameError"); attempt(s, false, "NameError");
    const third = attempt(s, false, "NameError");
    expect(third.events).toContain("review_scheduled");
    expect(E.reviewQueue(s, catalog).length).toBeGreaterThan(0);
    expect(Object.values(s.mistakes)[0].count).toBeGreaterThanOrEqual(3);
  });

  it("keeps code only for the latest attempts per item", () => {
    const s = emptyState();
    for (let i = 0; i < 8; i++) attempt(s, false);
    expect(s.attempts.filter((a) => a.code !== null)).toHaveLength(5);
  });

  it("dashboard: empty state for a new learner, then current lesson and counts (no percentages)", () => {
    const s = emptyState();
    const d0 = E.dashboard(s, catalog);
    expect(d0.isNew).toBe(true);
    expect(d0.next).toMatchObject({ type: "lesson", id: lessons[0].id });
    E.touchLesson(s, catalog, lesson.id, "objective");
    attempt(s, true);
    const d1 = E.dashboard(s, catalog);
    expect(d1.isNew).toBe(false);
    expect(d1.currentLesson?.id).toBe(lesson.id);
    expect(d1.counts.exercisesPassed).toBe(1);
    expect(JSON.stringify(d1)).not.toMatch(/percent/i);
  });

  it("reset clears progress but keeps settings", () => {
    const s = emptyState();
    E.setSettings(s, { theme: "light" } as never);
    attempt(s, true);
    E.resetProgress(s);
    expect(s.attempts).toHaveLength(0);
    expect(s.settings).toMatchObject({ theme: "light" });
  });

  it("builds a compact tutor context", () => {
    const s = emptyState();
    attempt(s, false, "NameError");
    E.unlockHint(s, catalog, ex.id, 1);
    const c = E.tutorLearnerContext(s, catalog, ex.id, lesson.id);
    expect(c.hintsUnlocked).toBe(1);
    expect(c.solutionUnlocked).toBe(false);
    expect(c.attempts[0]).toMatchObject({ passed: false, errorType: "NameError" });
    expect(c.mastery.length).toBeGreaterThan(0);
  });
});

describe("state migration", () => {
  it("rejects newer or invalid state", () => {
    expect(() => migrateState({ ...emptyState(), version: STATE_VERSION + 1 })).toThrow();
    expect(() => migrateState({ version: 1, attempts: "nope" })).toThrow();
    expect(migrateState(JSON.parse(JSON.stringify(emptyState())))).toBeTruthy();
  });
});

describe("backup", () => {
  it("round-trips", async () => {
    const s = emptyState(); attempt(s, true);
    const b = await makeBackup(s);
    const parsed = await parseBackup(JSON.stringify(b));
    expect(parsed.state).toEqual(migrateState(JSON.parse(JSON.stringify(s))));
    expect(parsed.summary.attempts).toBe(1);
  });
  it("rejects corrupted, foreign, too-new and tampered files", async () => {
    const s = emptyState(); attempt(s, true);
    const good = await makeBackup(s);
    const code = async (text: string) => { try { await parseBackup(text); return "ok"; } catch (e) { return e instanceof BackupError ? e.code : "other"; } };
    expect(await code("{not json")).toBe("not_json");
    expect(await code(JSON.stringify({ hello: 1 }))).toBe("not_backup");
    expect(await code(JSON.stringify({ ...good, formatVersion: 99 }))).toBe("too_new");
    expect(await code(JSON.stringify({ ...good, state: { ...good.state, attempts: [] } }))).toBe("checksum");
    expect(await code(JSON.stringify({ ...good, state: { ...good.state, attempts: "x" } }))).not.toBe("ok");
    expect(await code(JSON.stringify({ ...good, state: undefined }))).toBe("no_state");
  });
});

describe("repository", () => {
  const repoWith = (backend: MemoryBackend) => new LearnerRepository(async () => ({ backend, fallbackReason: null }), { debounceMs: 1, persist: async () => true });

  it("loads, mutates and persists", async () => {
    const backend = new MemoryBackend();
    const repo = repoWith(backend);
    await repo.init();
    expect(repo.getStatus()).toMatchObject({ phase: "ready", backend: "memory", persistent: false });
    repo.mutate((s) => E.setOnboarded(s));
    expect(await repo.flush()).toBe(true);
    const again = repoWith(backend);
    await again.init();
    expect(again.getState().onboarded).toBe(true);
  });

  it("shows a failure honestly and recovers on retry", async () => {
    const backend = new MemoryBackend();
    const repo = repoWith(backend);
    await repo.init();
    backend.setFailure(new StorageFailure("quota", "Storage is full."));
    repo.mutate((s) => E.setOnboarded(s));
    expect(await repo.flush()).toBe(false);
    expect(repo.getStatus()).toMatchObject({ dirty: true, error: { kind: "quota" } });
    expect(repo.getState().onboarded).toBe(true); // nothing lost in memory
    backend.setFailure(null);
    expect(await repo.flush()).toBe(true);
    expect(repo.getStatus()).toMatchObject({ dirty: false, error: null });
  });

  it("restore is atomic: a failed write leaves the current state untouched", async () => {
    const backend = new MemoryBackend();
    const repo = repoWith(backend);
    await repo.init();
    repo.mutate((s) => { E.setOnboarded(s); attempt(s, true); });
    await repo.flush();
    const other = emptyState();
    const text = JSON.stringify(await makeBackup(other));
    backend.setFailure(new StorageFailure("unknown", "disk error"));
    await expect(repo.importBackup(text)).rejects.toThrow();
    expect(repo.getState().attempts).toHaveLength(1);
    backend.setFailure(null);
    await expect(repo.importBackup("{broken")).rejects.toThrow(BackupError);
    expect(repo.getState().attempts).toHaveLength(1);
    await repo.importBackup(text);
    expect(repo.getState().attempts).toHaveLength(0);
  });

  it("sets unreadable saved data aside and starts fresh with an explanation", async () => {
    const backend = new MemoryBackend({ version: 1, attempts: "garbage" });
    const repo = repoWith(backend);
    await repo.init();
    expect(repo.getStatus().recovered).toMatch(/set aside/);
    expect(repo.getState().attempts).toEqual([]);
  });
});
