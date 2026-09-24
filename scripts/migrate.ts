// Applies pending schema migrations to the database selected by DATABASE_URL (Postgres) or SQLITE_PATH (SQLite).
// Usage: DATABASE_URL=postgres://... npm run db:migrate
import { join } from "node:path";
import { migrate, schemaVersion } from "../src/lib/db/migrations";

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  const db = /^postgres(ql)?:\/\//.test(url)
    ? (await import("../src/lib/db/postgres")).createPostgresDb(url)
    : (await import("../src/lib/db/sqlite")).createSqliteDb(process.env.SQLITE_PATH ?? join(process.cwd(), "data", "pytutor.db"));
  const applied = await migrate(db);
  console.log(`[migrate] ${db.dialect}: applied ${applied.length ? applied.join(", ") : "nothing"}; schema version ${await schemaVersion(db)}`);
  await db.close();
}
main().catch((e) => { console.error("[migrate] failed:", e instanceof Error ? e.message : e); process.exit(1); });
