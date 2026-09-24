import "server-only";
import { NextResponse, type NextRequest } from "next/server";

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public extra?: Record<string, unknown>) { super(message); }
}

export function json(data: unknown, init?: ResponseInit) {
  const res = NextResponse.json(data, init);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

/** Client IP as seen by the platform. On Vercel these headers are set by the edge, not the client. */
export function clientIp(req: NextRequest) {
  const h = req.headers;
  return (h.get("x-vercel-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0].trim() || "local").slice(0, 64);
}

/** Blocks cross-site use of our API from other web pages (defence in depth; there are no cookies to steal). */
export function checkSameOrigin(req: NextRequest) {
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

export async function readJson(req: NextRequest, maxBytes: number) {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new HttpError(413, "too_large", "Request too large.");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "too_large", "Request too large.");
  try { return JSON.parse(text) as unknown; } catch { throw new HttpError(400, "bad_json", "Invalid JSON."); }
}

export function errorResponse(e: unknown) {
  if (e instanceof HttpError) return json({ error: e.message, code: e.code, ...(e.extra ?? {}) }, { status: e.status });
  console.error("[api] unexpected error", e instanceof Error ? e.message : "unknown");
  return json({ error: "Something went wrong on our side. Please try again.", code: "internal" }, { status: 500 });
}
