import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { Db, Param, Row } from "./types";

// node:sqlite is loaded via getBuiltinModule so bundlers never try to resolve it.
type SqliteModule = typeof import("node:sqlite");

/**
 * SQLite driver (development and tests). node:sqlite is synchronous, so to keep
 * transactions isolated from other concurrent requests we serialise transactions
 * with an async lock and make non-transactional statements wait for it.
 */
export function createSqliteDb(path: string): Db {
  const mod = process.getBuiltinModule("node:sqlite") as SqliteModule;
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const conn = new mod.DatabaseSync(path);
  conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  const inTx = new AsyncLocalStorage<boolean>();
  let lock: Promise<void> = Promise.resolve();

  const norm = (params: Param[] = []) => params.map((p) => (typeof p === "boolean" ? (p ? 1 : 0) : p));
  const plain = <T>(row: unknown) => (row ? ({ ...(row as object) } as T) : undefined);

  async function waitIfLocked() {
    if (!inTx.getStore()) await lock;
  }

  const db: Db = {
    dialect: "sqlite",
    async all<T = Row>(sql: string, params?: Param[]) {
      await waitIfLocked();
      return conn.prepare(sql).all(...(norm(params) as never[])).map((r) => plain<T>(r) as T);
    },
    async get<T = Row>(sql: string, params?: Param[]) {
      await waitIfLocked();
      return plain<T>(conn.prepare(sql).get(...(norm(params) as never[])));
    },
    async run(sql: string, params?: Param[]) {
      await waitIfLocked();
      const r = conn.prepare(sql).run(...(norm(params) as never[]));
      return { changes: Number(r.changes) };
    },
    async exec(sql: string) {
      await waitIfLocked();
      conn.exec(sql);
    },
    async tx<T>(fn: (d: Db) => Promise<T>) {
      if (inTx.getStore()) return fn(db);
      let release!: () => void;
      const prev = lock;
      lock = new Promise<void>((r) => (release = r));
      await prev;
      try {
        return await inTx.run(true, async () => {
          conn.exec("BEGIN IMMEDIATE");
          try {
            const out = await fn(db);
            conn.exec("COMMIT");
            return out;
          } catch (e) {
            conn.exec("ROLLBACK");
            throw e;
          }
        });
      } finally {
        release();
      }
    },
    async close() {
      conn.close();
    },
  };
  return db;
}
