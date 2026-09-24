import type { NextRequest } from "next/server";
import { checkSameOrigin, clientIp, errorResponse, json, readJson, HttpError } from "@/lib/server/http";
import { askTutor, tutorStatusFor, TutorRequestSchema } from "@/lib/server/tutor/tutor";
import { tokenFromRequest } from "@/lib/server/tutor/access";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tutor availability for this client. Stateless: no accounts, no stored history. */
export async function GET(req: NextRequest) {
  try { return json({ status: await tutorStatusFor(clientIp(req), tokenFromRequest(req)) }); } catch (e) { return errorResponse(e); }
}

export async function POST(req: NextRequest) {
  try {
    checkSameOrigin(req);
    const parsed = TutorRequestSchema.safeParse(await readJson(req, 64 * 1024));
    if (!parsed.success) throw new HttpError(400, "invalid", "The tutor request was malformed.");
    if (parsed.data.mode === "free" && !parsed.data.message.trim()) throw new HttpError(400, "invalid", "Type a question first.");
    const r = await askTutor(clientIp(req), parsed.data, tokenFromRequest(req));
    return json(r, { status: r.ok ? 200 : r.status.state === "locked" ? 401 : "retryAfterSec" in r && r.retryAfterSec ? 429 : 200, headers: "retryAfterSec" in r && r.retryAfterSec ? { "Retry-After": String(r.retryAfterSec) } : undefined });
  } catch (e) { return errorResponse(e); }
}
