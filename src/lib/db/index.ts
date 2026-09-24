import "server-only";
import { join } from "node:path";
import type { Db } from "./types";
import { migrate, schemaVersion, LATEST_SCHEMA_VERSION } from "./migrations";

export type { Db } from "./types";

let dbPromise: Promise<Db> | null = null;

/** Which driver the environment selects. DATABASE_URL (postgres://) => Postgres, else SQLite. */
export function selectedDriver(): "postgres" | "sqlite" {
  const url = process.env.DATABASE_URL ?? "";
  return /^postgres(ql)?:\/\//.test(url) ? "postgres" : "sqlite";
}

async function open(): Promise<Db> {
  if (selectedDriver() === "postgres") {
    const { createPostgresDb } = await import("./postgres");
    const db = createPostgresDb(process.env.DATABASE_URL!);
    const v = await schemaVersion(db);
    if (v < LATEST_SCHEMA_VERSION) {
      if (process.env.DB_AUTO_MIGRATE === "1") await migrate(db);
      else throw new Error(`Database schema is at version ${v}, expected ${LATEST_SCHEMA_VERSION}. Run "npm run db:migrate".`);
    }
    return db;
  }
  if (process.env.VERCEL && process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL (Postgres) must be set in production on Vercel; SQLite is for local development only.");
  }
  const { createSqliteDb } = await import("./sqlite");
  const path = process.env.SQLITE_PATH ?? join(process.cwd(), "data", "pytutor.db");
  const db = createSqliteDb(path);
  await migrate(db);
  return db;
}

export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = open().catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

/** Test helper: swap in a specific database. */
export function __setDbForTests(db: Db | null) {
  dbPromise = db ? Promise.resolve(db) : null;
}
