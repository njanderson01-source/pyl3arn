import type { Db } from "./types";

/**
 * Schema migrations. The SQL is written to be valid on both SQLite and Postgres:
 * TEXT ids, BIGINT millisecond timestamps, INTEGER booleans, TEXT JSON.
 */
export const MIGRATIONS: { version: number; name: string; sql: string[] }[] = [
  {
    version: 1,
    name: "initial",
    sql: [
      `CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE,
        email TEXT UNIQUE,
        password_hash TEXT,
        is_guest INTEGER NOT NULL DEFAULT 0,
        display_name TEXT NOT NULL,
        onboarded INTEGER NOT NULL DEFAULT 0,
        diagnostic_json TEXT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      )`,
      `CREATE TABLE sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL,
        last_seen_at BIGINT NOT NULL,
        csrf_token TEXT NOT NULL,
        user_agent TEXT
      )`,
      `CREATE INDEX idx_sessions_user ON sessions(user_id)`,
      `CREATE TABLE settings (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        json TEXT NOT NULL,
        updated_at BIGINT NOT NULL
      )`,
      `CREATE TABLE lesson_progress (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        lesson_id TEXT NOT NULL,
        status TEXT NOT NULL,
        steps_json TEXT NOT NULL DEFAULT '[]',
        started_at BIGINT NOT NULL,
        completed_at BIGINT,
        updated_at BIGINT NOT NULL,
        PRIMARY KEY (user_id, lesson_id)
      )`,
      `CREATE TABLE attempts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        item_id TEXT NOT NULL,
        lesson_id TEXT,
        project_id TEXT,
        concepts_json TEXT NOT NULL,
        passed INTEGER NOT NULL,
        tests_passed INTEGER NOT NULL DEFAULT 0,
        tests_total INTEGER NOT NULL DEFAULT 0,
        results_json TEXT NOT NULL DEFAULT '[]',
        code TEXT,
        error_type TEXT,
        hints_used INTEGER NOT NULL DEFAULT 0,
        solution_viewed INTEGER NOT NULL DEFAULT 0,
        created_at BIGINT NOT NULL
      )`,
      `CREATE INDEX idx_attempts_user_item ON attempts(user_id, item_id)`,
      `CREATE INDEX idx_attempts_user_time ON attempts(user_id, created_at)`,
      `CREATE TABLE hint_usage (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        level INTEGER NOT NULL,
        created_at BIGINT NOT NULL,
        PRIMARY KEY (user_id, item_id, level)
      )`,
      `CREATE TABLE code_saves (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        context_key TEXT NOT NULL,
        code TEXT NOT NULL,
        stdin TEXT NOT NULL DEFAULT '',
        updated_at BIGINT NOT NULL,
        PRIMARY KEY (user_id, context_key)
      )`,
      `CREATE TABLE projects (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        project_id TEXT NOT NULL,
        status TEXT NOT NULL,
        completed_json TEXT NOT NULL DEFAULT '[]',
        decisions_json TEXT NOT NULL DEFAULT '{}',
        reflections_json TEXT NOT NULL DEFAULT '{}',
        started_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        completed_at BIGINT,
        PRIMARY KEY (user_id, project_id)
      )`,
      `CREATE TABLE mastery (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        concept_id TEXT NOT NULL,
        level INTEGER NOT NULL,
        needs_review INTEGER NOT NULL DEFAULT 0,
        evidence_json TEXT NOT NULL DEFAULT '{}',
        updated_at BIGINT NOT NULL,
        PRIMARY KEY (user_id, concept_id)
      )`,
      `CREATE TABLE review_items (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        concept_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL,
        due_at BIGINT NOT NULL,
        interval_days INTEGER NOT NULL DEFAULT 0,
        streak INTEGER NOT NULL DEFAULT 0,
        last_item_id TEXT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        UNIQUE (user_id, concept_id)
      )`,
      `CREATE TABLE mistakes (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        mistake_key TEXT NOT NULL,
        concept_id TEXT,
        count INTEGER NOT NULL DEFAULT 0,
        example TEXT,
        last_seen_at BIGINT NOT NULL,
        PRIMARY KEY (user_id, mistake_key)
      )`,
      `CREATE TABLE activity (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        ref TEXT,
        summary TEXT NOT NULL,
        created_at BIGINT NOT NULL
      )`,
      `CREATE INDEX idx_activity_user_time ON activity(user_id, created_at)`,
      `CREATE TABLE tutor_messages (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        context_key TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at BIGINT NOT NULL
      )`,
      `CREATE INDEX idx_tutor_user_ctx ON tutor_messages(user_id, context_key, created_at)`,
      `CREATE TABLE tutor_usage (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        day TEXT NOT NULL,
        month TEXT NOT NULL,
        model TEXT NOT NULL,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        cost_usd REAL NOT NULL DEFAULT 0,
        ok INTEGER NOT NULL DEFAULT 1,
        created_at BIGINT NOT NULL
      )`,
      `CREATE INDEX idx_tutor_usage_user_day ON tutor_usage(user_id, day)`,
      `CREATE INDEX idx_tutor_usage_month ON tutor_usage(month)`,
      `CREATE TABLE rate_limits (
        key TEXT PRIMARY KEY,
        window_start BIGINT NOT NULL,
        count INTEGER NOT NULL
      )`,
    ],
  },
];

export async function migrate(db: Db): Promise<number[]> {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at BIGINT NOT NULL)`);
  const applied = new Set((await db.all<{ version: number }>(`SELECT version FROM schema_migrations`)).map((r) => Number(r.version)));
  const done: number[] = [];
  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    await db.tx(async (t) => {
      for (const stmt of m.sql) await t.exec(stmt);
      await t.run(`INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)`, [m.version, m.name, Date.now()]);
    });
    done.push(m.version);
  }
  return done;
}

export async function schemaVersion(db: Db): Promise<number> {
  try {
    const r = await db.get<{ v: number | null }>(`SELECT MAX(version) AS v FROM schema_migrations`);
    return Number(r?.v ?? 0);
  } catch {
    return 0;
  }
}

export const LATEST_SCHEMA_VERSION = Math.max(...MIGRATIONS.map((m) => m.version));
