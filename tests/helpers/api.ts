import { NextRequest } from "next/server";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSqliteDb } from "@/lib/db/sqlite";
import { migrate } from "@/lib/db/migrations";
import { __setDbForTests, type Db } from "@/lib/db";

export async function freshDb(): Promise<Db> {
  const dir = mkdtempSync(join(tmpdir(), "pytutor-int-"));
  const db = createSqliteDb(join(dir, "t.db"));
  await migrate(db);
  __setDbForTests(db);
  return db;
}

type Handler = (req: NextRequest) => Promise<Response>;

/** A tiny cookie-jar client that calls route handlers directly, like a browser on the same origin. */
export class Client {
  cookie = "";
  csrf = "";
  ip = `10.0.0.${Math.floor(Math.random() * 250) + 1}`;
  async call(handler: Handler, method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
    const headers: Record<string, string> = { host: "localhost", "x-forwarded-for": this.ip, ...extra };
    if (this.cookie) headers.cookie = this.cookie;
    if (method !== "GET") {
      headers["content-type"] ??= "application/json";
      headers.origin ??= "http://localhost";
      if (this.csrf && !("x-csrf-token" in extra)) headers["x-csrf-token"] = this.csrf;
    }
    for (const [k, v] of Object.entries(extra)) if (v === "") delete headers[k];
    const req = new NextRequest(`http://localhost${path}`, { method, headers, body: method === "GET" ? undefined : JSON.stringify(body ?? {}) });
    const res = await handler(req);
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      this.cookie = pair.endsWith("=") ? "" : pair;
    }
    const data = await res.json().catch(() => ({}));
    if (typeof data.csrfToken === "string") this.csrf = data.csrfToken;
    return { status: res.status, data, headers: res.headers };
  }
}
