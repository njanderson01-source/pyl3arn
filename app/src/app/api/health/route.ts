import { json } from "@/lib/server/http";
import { getTutorProviders } from "@/lib/server/tutor/config";
import { accessConfigured } from "@/lib/server/tutor/access";

export const dynamic = "force-dynamic";

/** Liveness. Booleans only: never secrets, model names, balances or error details. */
export async function GET() {
  const ids = getTutorProviders().map((p) => p.id);
  const access = accessConfigured();
  return json({ ok: true, tutor: ids.length > 0 && access, accessCodeConfigured: access, xaiConfigured: ids.includes("xai"), moonshotConfigured: ids.includes("moonshot"), kimiConfigured: ids.includes("kimi"), gatewayConfigured: ids.includes("gateway") });
}
