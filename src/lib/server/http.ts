import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { ZodType } from "zod";
import { getDb, type Db } from "@/lib/db";
import { SESSION_COOKIE, csrfMatches, getSessionUser, type SessionUser } from "./auth/session";
import { rateLimit } from "./ratelimit";

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export interface Ctx<B> {
  req: NextRequest;
  db: Db;
  user: SessionUser | null;
  body: B;
  ip: string;
}
export interface AuthedCtx<B> extends Ctx<B> { user: SessionUser }

type Limit = { name: string; limit: number; windowMs: number; by?: "ip" | "user" };

interface Opts<B> {
  auth?: "required" | "optional";
  body?: ZodType<B>;
  limits?: Limit[];
  /** Max request body in bytes (default 256 KB). */
  maxBody?: number;
}

export function clientIp(req: NextRequest) {
  return (req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local").slice(0, 64);
}

/** Operators can loosen/tighten every limit at once (tests use a larger scale because all traffic shares one IP). */
function rateLimitScale() {
  const n = Number(process.env.RATE_LIMIT_SCALE ?? 1);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Same-origin checks for state-changing requests (defence in depth on top of SameSite cookies + CSRF token). */
function checkOrigin(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw new HttpError(403, "cross_site", "Cross-site request blocked.");
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    let originHost = "";
    try { originHost = new URL(origin).host; } catch { /* invalid */ }
    if (!host || originHost !== host) throw new HttpError(403, "bad_origin", "Request origin not allowed.");
  }
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().startsWith("application/json")) throw new HttpError(415, "json_required", "Requests must be JSON.");
}

export function json(data: unknown, init?: ResponseInit) {
  const res = NextResponse.json(data, init);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export function route<B = undefined>(opts: Opts<B>, fn: (ctx: Ctx<B>) => Promise<unknown>) {
  return async (req: NextRequest, routeCtx?: unknown): Promise<Response> => {
    void routeCtx;
    try {
      const db = await getDb();
      const unsafe = UNSAFE.has(req.method);
      if (unsafe) checkOrigin(req);
      const user = await getSessionUser(db, req.cookies.get(SESSION_COOKIE)?.value);
      if (opts.auth === "required" && !user) throw new HttpError(401, "unauthenticated", "Please sign in.");
      if (unsafe && user && !csrfMatches(user.csrfToken, req.headers.get("x-csrf-token"))) {
        throw new HttpError(403, "csrf", "Your session token is out of date. Refresh the page and try again.");
      }
      const ip = clientIp(req);
      for (const l of opts.limits ?? []) {
        const who = l.by === "user" && user ? `u:${user.id}` : `ip:${ip}`;
        const r = await rateLimit(db, `${l.name}:${who}`, Math.ceil(l.limit * rateLimitScale()), l.windowMs);
        if (!r.ok) throw new HttpError(429, "rate_limited", `Too many requests. Try again in ${r.retryAfter} seconds.`, { retryAfter: r.retryAfter });
      }
      let body = undefined as B;
      if (opts.body) {
        const text = await req.text();
        if (text.length > (opts.maxBody ?? 256 * 1024)) throw new HttpError(413, "too_large", "Request is too large.");
        let parsed: unknown;
        try { parsed = text ? JSON.parse(text) : {}; } catch { throw new HttpError(400, "bad_json", "Invalid JSON."); }
        const res = opts.body.safeParse(parsed);
        if (!res.success) {
          const issue = res.error.issues[0];
          throw new HttpError(400, "invalid", issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid request.");
        }
        body = res.data;
      }
      const out = await fn({ req, db, user, body, ip });
      if (out instanceof Response) return out;
      return json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) {
        const res = json({ error: e.message, code: e.code, ...e.extra }, { status: e.status });
        if (e.status === 429 && e.extra?.retryAfter) res.headers.set("Retry-After", String(e.extra.retryAfter));
        return res;
      }
      console.error("[api] unhandled error", req.method, req.nextUrl.pathname, e instanceof Error ? e.message : "unknown");
      return json({ error: "Something went wrong on our side. Please try again.", code: "server_error" }, { status: 500 });
    }
  };
}

export function requireUser<B>(ctx: Ctx<B>): SessionUser {
  if (!ctx.user) throw new HttpError(401, "unauthenticated", "Please sign in.");
  return ctx.user;
}
