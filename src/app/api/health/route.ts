import { json } from "@/lib/server/http";
import { getDb, selectedDriver } from "@/lib/db";
import { schemaVersion, LATEST_SCHEMA_VERSION } from "@/lib/db/migrations";
import { getTutorProvider } from "@/lib/server/tutor/config";

export const dynamic = "force-dynamic";

/** Liveness/readiness. Reports booleans only; never secrets, model names or error details. */
export async function GET() {
  const provider = getTutorProvider();
  const tutor = provider ? (await provider.configured()).ok : false;
  try {
    const db = await getDb();
    const v = await schemaVersion(db);
    return json({ ok: v === LATEST_SCHEMA_VERSION, db: selectedDriver(), schema: v, tutor });
  } catch {
    return json({ ok: false, db: selectedDriver(), tutor }, { status: 503 });
  }
}
