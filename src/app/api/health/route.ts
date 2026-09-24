import { json } from "@/lib/server/http";
import { getTutorProviders } from "@/lib/server/tutor/config";

export const dynamic = "force-dynamic";

/** Liveness. Booleans only: never secrets, model names, balances or error details. */
export async function GET() {
  const ids = getTutorProviders().map((p) => p.id);
  return json({ ok: true, tutor: ids.length > 0, gatewayConfigured: ids.includes("gateway"), fallbackConfigured: ids.includes("kimi") });
}
