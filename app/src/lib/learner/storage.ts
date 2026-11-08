/**
 * Storage backends for the learner document. IndexedDB is preferred (large quota, async, durable);
 * localStorage is a fallback when IndexedDB is unavailable or blocked; memory is the last resort
 * (progress then only lasts until the tab closes, and the UI says so).
 */
export type BackendKind = "indexeddb" | "localstorage" | "memory";

export interface StorageBackend {
  readonly kind: BackendKind;
  load(): Promise<unknown | null>;
  save(doc: unknown): Promise<void>;
  /** Keeps an unreadable document aside instead of overwriting it. */
  quarantine(raw: unknown): Promise<void>;
}

export class StorageFailure extends Error {
  constructor(public kind: "quota" | "blocked" | "unavailable" | "unknown", message: string) { super(message); }
}

const DB_NAME = "python-ai-tutor";
const STORE = "kv";
const KEY = "learner";
const LS_KEY = "python-ai-tutor:learner";

function classify(e: unknown): StorageFailure {
  const name = (e as { name?: string })?.name ?? "";
  const msg = (e as { message?: string })?.message ?? String(e);
  if (name === "QuotaExceededError" || /quota/i.test(msg)) return new StorageFailure("quota", "Your browser's storage for this site is full.");
  if (name === "InvalidStateError" || name === "SecurityError" || name === "NotAllowedError") return new StorageFailure("unavailable", "This browser isn't allowing the app to store data (private browsing or a privacy setting).");
  return new StorageFailure("unknown", `Saving failed: ${msg.slice(0, 200)}`);
}

export class IndexedDbBackend implements StorageBackend {
  readonly kind = "indexeddb" as const;
  private constructor(private db: IDBDatabase) {
    db.onversionchange = () => db.close();
  }

  static open(timeoutMs = 4000): Promise<IndexedDbBackend> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); fn(); } };
      const timer = setTimeout(() => done(() => reject(new StorageFailure("blocked", "The browser's database didn't respond (it may be blocked by another tab or a privacy setting)."))), timeoutMs);
      let req: IDBOpenDBRequest;
      try {
        if (typeof indexedDB === "undefined" || !indexedDB) throw new StorageFailure("unavailable", "IndexedDB isn't available in this browser.");
        req = indexedDB.open(DB_NAME, 1);
      } catch (e) {
        done(() => reject(e instanceof StorageFailure ? e : classify(e)));
        return;
      }
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
      req.onsuccess = () => done(() => resolve(new IndexedDbBackend(req.result)));
      req.onerror = () => done(() => reject(classify(req.error)));
      req.onblocked = () => done(() => reject(new StorageFailure("blocked", "Another tab is upgrading the app's database. Close other tabs of this app and retry.")));
    });
  }

  private tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      let result: T | undefined;
      let tx: IDBTransaction;
      try { tx = this.db.transaction(STORE, mode); } catch (e) { reject(classify(e)); return; }
      const r = fn(tx.objectStore(STORE));
      if (r) r.onsuccess = () => { result = r.result; };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(classify(tx.error));
      tx.onerror = () => reject(classify(tx.error));
    });
  }

  async load() { return (await this.tx<unknown>("readonly", (s) => s.get(KEY))) ?? null; }
  async save(doc: unknown) { await this.tx("readwrite", (s) => s.put(doc, KEY)); }
  async quarantine(raw: unknown) { await this.tx("readwrite", (s) => s.put(raw, `${KEY}:unreadable:${Date.now()}`)); }
}

export class LocalStorageBackend implements StorageBackend {
  readonly kind = "localstorage" as const;
  static open(): LocalStorageBackend {
    try {
      const probe = `${LS_KEY}:probe`;
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
    } catch (e) { throw classify(e); }
    return new LocalStorageBackend();
  }
  async load() {
    const raw = localStorage.getItem(LS_KEY);
    if (raw === null) return null;
    try { return JSON.parse(raw); } catch { return { __unparseable: raw.slice(0, 1000) }; }
  }
  async save(doc: unknown) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(doc)); } catch (e) { throw classify(e); }
  }
  async quarantine(raw: unknown) {
    try { localStorage.setItem(`${LS_KEY}:unreadable:${Date.now()}`, JSON.stringify(raw).slice(0, 2_000_000)); } catch { /* best effort */ }
  }
}

export class MemoryBackend implements StorageBackend {
  readonly kind = "memory" as const;
  private doc: unknown = null;
  constructor(initial: unknown = null, private failWith: StorageFailure | null = null) { this.doc = initial; }
  setFailure(f: StorageFailure | null) { this.failWith = f; }
  async load() { return this.doc === null ? null : structuredClone(this.doc); }
  async save(doc: unknown) { if (this.failWith) throw this.failWith; this.doc = structuredClone(doc); }
  async quarantine() { /* nothing to keep */ }
}

/** IndexedDB, else localStorage, else memory. Returns the reason the preferred backend wasn't used. */
export async function openBestBackend(): Promise<{ backend: StorageBackend; fallbackReason: StorageFailure | null }> {
  let reason: StorageFailure | null = null;
  try { return { backend: await IndexedDbBackend.open(), fallbackReason: null }; }
  catch (e) { reason = e instanceof StorageFailure ? e : classify(e); }
  try { return { backend: LocalStorageBackend.open(), fallbackReason: reason }; }
  catch (e) { reason = e instanceof StorageFailure ? e : classify(e); }
  return { backend: new MemoryBackend(), fallbackReason: reason };
}

/** Asks the browser not to evict our data under storage pressure. Returns null if unsupported. */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch { return null; }
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e && typeof e.usage === "number" && typeof e.quota === "number" ? { usage: e.usage, quota: e.quota } : null;
  } catch { return null; }
}
