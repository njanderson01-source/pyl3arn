import type { NextRequest } from "next/server";
import { checkSameOrigin, clientIp, errorResponse, json, readJson } from "@/lib/server/http";
import { redeemCode } from "@/lib/server/tutor/access";

export const dynamic = "force-dynamic";

/** Exchanges the private tutor access code for a signed device token. Same answer for every wrong code. */
export async function POST(req: NextRequest) {
  try {
    checkSameOrigin(req);
    const body = (await readJson(req, 2048)) as { code?: unknown } | null;
    const r = redeemCode(clientIp(req), body && typeof body === "object" ? body.code : undefined);
    if (r.ok) return json({ ok: true, token: r.token });
    if (r.reason === "disabled") return json({ ok: false, code: "disabled", error: "The AI Tutor is switched off on this server." }, { status: 503 });
    if (r.reason === "locked") return json({ ok: false, code: "locked", error: "Too many wrong codes. Try again later.", retryAfterSec: r.retryAfterSec }, { status: 429, headers: { "Retry-After": String(r.retryAfterSec ?? 900) } });
    return json({ ok: false, code: "invalid", error: "That access code isn't valid." }, { status: 401 });
  } catch (e) { return errorResponse(e); }
}
