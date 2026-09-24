/**
 * The learner repository: the only place that reads/writes learner state. UI code calls `mutate()` with
 * engine functions; the repository applies them to a copy, publishes the new state, and persists it.
 * Swap the StorageBackend to change where data lives (IndexedDB today; a server later).
 */
import { emptyState, migrateState, type LearnerState } from "./types";
import { openBestBackend, requestPersistence, StorageFailure, type BackendKind, type StorageBackend } from "./storage";
import { makeBackup, parseBackup } from "./backup";

export interface RepoStatus {
  phase: "loading" | "ready";
  backend: BackendKind | null;
  /** navigator.storage.persisted(): true = protected from automatic eviction; null = unknown/unsupported. */
  persistent: boolean | null;
  saving: boolean;
  /** Changes exist that haven't been written to storage yet. */
  dirty: boolean;
  error: { kind: StorageFailure["kind"]; message: string } | null;
  /** Why the preferred storage (IndexedDB) couldn't be used, if it couldn't. */
  fallbackReason: string | null;
  /** Set when saved data couldn't be read and was set aside. */
  recovered: string | null;
  lastSavedAt: number | null;
}

type Listener = () => void;
const CHANNEL = "python-ai-tutor";
/**
 * IndexedDB writes are asynchronous and can be cut off when a tab is closed or reloaded right after a change.
 * On pagehide we therefore also write a synchronous localStorage "journal" copy; on the next start the newer of
 * (IndexedDB, journal) wins and the journal is cleared after the next successful save.
 */
const JOURNAL_KEY = "python-ai-tutor:journal";
function readJournal(): unknown | null {
  try { const raw = typeof localStorage !== "undefined" ? localStorage.getItem(JOURNAL_KEY) : null; return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function clearJournal() { try { if (typeof localStorage !== "undefined") localStorage.removeItem(JOURNAL_KEY); } catch { /* ignore */ } }

export class LearnerRepository {
  private state: LearnerState = emptyState();
  private status: RepoStatus = { phase: "loading", backend: null, persistent: null, saving: false, dirty: false, error: null, fallbackReason: null, recovered: null, lastSavedAt: null };
  private listeners = new Set<Listener>();
  private backend: StorageBackend | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<boolean> | null = null;
  private again = false;
  private channel: BroadcastChannel | null = null;
  private initPromise: Promise<void> | null = null;
  private lastSaved: LearnerState | null = null;

  constructor(private open: () => Promise<{ backend: StorageBackend; fallbackReason: StorageFailure | null }> = openBestBackend, private opts: { debounceMs?: number; persist?: () => Promise<boolean | null> } = {}) {}

  init(): Promise<void> {
    if (!this.initPromise) this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit() {
    const { backend, fallbackReason } = await this.open();
    this.backend = backend;
    let recovered: string | null = null;
    let loaded: LearnerState | null = null;
    try {
      const raw = await backend.load();
      if (raw !== null) {
        try { loaded = migrateState(raw); }
        catch (e) {
          await backend.quarantine(raw).catch(() => {});
          recovered = `Your saved progress couldn't be read (${e instanceof Error ? e.message : "unknown problem"}). It was set aside and a fresh start was made. If you have a backup, restore it in Settings.`;
        }
      }
    } catch (e) {
      this.setStatus({ error: toError(e) });
    }
    let fromJournal = false;
    if (backend.kind === "indexeddb") {
      const j = readJournal();
      if (j) {
        try {
          const js = migrateState(j);
          if (js.updatedAt > (loaded?.updatedAt ?? 0)) { loaded = js; fromJournal = true; } else clearJournal();
        } catch { clearJournal(); }
      }
    }
    this.state = loaded ?? emptyState();
    const memoryReason = backend.kind === "memory"
      ? `${fallbackReason?.message ?? "Storage is unavailable."} Progress will be lost when you close this tab. Download a backup in Settings to keep it.`
      : fallbackReason && backend.kind === "localstorage" ? `Using basic storage because: ${fallbackReason.message}` : null;
    const persistent = backend.kind === "memory" ? false : await (this.opts.persist ?? requestPersistence)();
    this.setStatus({ phase: "ready", backend: backend.kind, persistent, fallbackReason: memoryReason, recovered, dirty: fromJournal });
    if (fromJournal) void this.flush();
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(CHANNEL);
      this.channel.onmessage = (ev) => { if (ev.data?.type === "saved") void this.reloadFromStorage(); };
    }
    if (typeof window !== "undefined") {
      const flushNow = () => {
        if (!this.status.dirty) return;
        if (this.backend?.kind === "indexeddb") { try { localStorage.setItem(JOURNAL_KEY, JSON.stringify(this.state)); } catch { /* best effort */ } }
        void this.flush();
      };
      window.addEventListener("pagehide", flushNow);
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushNow(); });
    }
  }

  /** Another tab saved: pick up its changes unless we have unsaved edits of our own (last writer wins). */
  private async reloadFromStorage() {
    if (!this.backend || this.status.dirty || this.status.saving) return;
    try {
      const raw = await this.backend.load();
      if (raw) { this.state = migrateState(raw); this.emit(); }
    } catch { /* keep current state */ }
  }

  subscribe = (l: Listener) => { this.listeners.add(l); return () => { this.listeners.delete(l); }; };
  getState = () => this.state;
  getStatus = () => this.status;

  private emit() { for (const l of this.listeners) l(); }
  private setStatus(patch: Partial<RepoStatus>) { this.status = { ...this.status, ...patch }; this.emit(); }

  /** Applies `fn` to a copy of the state. If `fn` throws, nothing changes. */
  mutate<T>(fn: (draft: LearnerState) => T): T {
    const draft = structuredClone(this.state);
    const result = fn(draft);
    draft.updatedAt = Date.now();
    this.state = draft;
    this.status = { ...this.status, dirty: true };
    this.emit();
    this.scheduleSave();
    return result;
  }

  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => { this.saveTimer = null; void this.flush(); }, this.opts.debounceMs ?? 150);
  }

  /** Writes the current state now. Resolves true on success. Safe to call repeatedly (also the "Retry" button). */
  flush(): Promise<boolean> {
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
    if (this.inFlight) { this.again = true; return this.inFlight; }
    this.inFlight = (async () => {
      let ok = false;
      do {
        this.again = false;
        const snapshot = this.state;
        this.setStatus({ saving: true });
        try {
          if (!this.backend) throw new StorageFailure("unavailable", "Storage isn't ready yet.");
          await this.backend.save(snapshot);
          this.lastSaved = snapshot;
          ok = true;
          if (this.backend.kind === "indexeddb") clearJournal();
          this.setStatus({ saving: false, error: null, dirty: this.state !== snapshot, lastSavedAt: Date.now() });
          this.channel?.postMessage({ type: "saved" });
        } catch (e) {
          ok = false;
          this.setStatus({ saving: false, error: toError(e), dirty: true });
          break;
        }
      } while (this.again || this.state !== this.lastSaved);
      return ok;
    })().finally(() => { this.inFlight = null; });
    return this.inFlight;
  }

  /** Replaces everything (restore/import). Storage is written first; on failure the current state is untouched. */
  async replaceAll(next: LearnerState) {
    if (!this.backend) throw new StorageFailure("unavailable", "Storage isn't ready yet.");
    if (this.inFlight) await this.inFlight.catch(() => false);
    const valid = migrateState(next);
    await this.backend.save(valid);
    this.state = valid;
    this.lastSaved = valid;
    this.setStatus({ dirty: false, error: null, lastSavedAt: Date.now() });
    this.channel?.postMessage({ type: "saved" });
  }

  async exportBackup() { return makeBackup(this.state); }
  async importBackup(text: string) {
    const parsed = await parseBackup(text);
    await this.replaceAll(parsed.state);
    return parsed;
  }
}

function toError(e: unknown): RepoStatus["error"] {
  if (e instanceof StorageFailure) return { kind: e.kind, message: e.message };
  return { kind: "unknown", message: e instanceof Error ? e.message.slice(0, 200) : "Saving failed." };
}
