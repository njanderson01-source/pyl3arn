import pg from "pg";
import type { Db, Param, Row } from "./types";

// BIGINT (int8) columns hold millisecond timestamps; parse them as JS numbers.
pg.types.setTypeParser(20, (v) => Number(v));

/** Converts `?` placeholders (shared SQL style) into Postgres `$n` placeholders. */
export function toPgPlaceholders(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

type Queryable = { query: (text: string, values?: unknown[]) => Promise<{ rows: unknown[]; rowCount: number | null }> };

function wrap(q: Queryable, txImpl: Db["tx"], close: Db["close"]): Db {
  return {
    dialect: "postgres",
    async all<T = Row>(sql: string, params: Param[] = []) {
      return (await q.query(toPgPlaceholders(sql), params)).rows as T[];
    },
    async get<T = Row>(sql: string, params: Param[] = []) {
      return (await q.query(toPgPlaceholders(sql), params)).rows[0] as T | undefined;
    },
    async run(sql: string, params: Param[] = []) {
      return { changes: (await q.query(toPgPlaceholders(sql), params)).rowCount ?? 0 };
    },
    async exec(sql: string) {
      await q.query(sql);
    },
    tx: txImpl,
    close,
  };
}

export function createPostgresDb(url: string): Db {
  const pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.PG_POOL_MAX ?? 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: /sslmode=disable/.test(url) || /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: true },
  });
  const tx = async <T>(fn: (d: Db) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    const inner = wrap(client, (f) => f(inner), async () => {});
    try {
      await client.query("BEGIN");
      const out = await fn(inner);
      await client.query("COMMIT");
      return out;
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  };
  return wrap(pool, tx, async () => pool.end());
}
