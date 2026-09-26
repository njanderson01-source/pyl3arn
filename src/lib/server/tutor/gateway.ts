import "server-only";
import { ProviderError, openAiCompatibleChat, type CompletionRequest, type TutorProvider } from "./provider";

/**
 * Vercel AI Gateway (OpenAI-compatible). On Vercel, auth is the deployment's short-lived OIDC token, so no key
 * exists anywhere. Spending is bounded by the team's free monthly credit: we never buy credits, so when the credit
 * is gone the gateway refuses (402). Before each call we also read the live credit balance (GET /v1/credits) and
 * stop using the gateway while it is below TUTOR_GATEWAY_MIN_BALANCE_USD, keeping a reserve.
 */
export const DEFAULT_GATEWAY_MODELS = ["spacexai/grok-4.1-fast-non-reasoning", "google/gemini-2.5-flash-lite"];

export function gatewayModels(): string[] {
  const env = process.env.TUTOR_MODELS?.split(",").map((s) => s.trim()).filter(Boolean);
  return env?.length ? env : DEFAULT_GATEWAY_MODELS;
}

async function resolveToken(): Promise<string | null> {
  if (process.env.AI_GATEWAY_API_KEY) return process.env.AI_GATEWAY_API_KEY;
  if (!process.env.VERCEL && !process.env.VERCEL_OIDC_TOKEN) return null;
  try {
    const { getVercelOidcToken } = await import("@vercel/oidc");
    return await getVercelOidcToken();
  } catch { return null; }
}

let creditCache: { at: number; balance: number | null } | null = null;
export function __resetCreditCache() { creditCache = null; }

export class GatewayProvider implements TutorProvider {
  readonly id = "gateway";
  private baseUrl = (process.env.AI_GATEWAY_BASE_URL || "https://ai-gateway.vercel.sh/v1").replace(/\/$/, "");

  configured() { return !!(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL); }

  /** Live credit balance in USD, cached for 60 s. null = couldn't read it. */
  async balance(): Promise<number | null> {
    if (creditCache && Date.now() - creditCache.at < 60_000) return creditCache.balance;
    let balance: number | null = null;
    const token = await resolveToken();
    if (token) {
      try {
        const res = await fetch(`${this.baseUrl}/credits`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000), cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { balance?: string | number };
          const n = Number(data.balance);
          balance = Number.isFinite(n) ? n : null;
        }
      } catch { balance = null; }
    }
    creditCache = { at: Date.now(), balance };
    return balance;
  }

  async precheck() {
    const min = Number(process.env.TUTOR_GATEWAY_MIN_BALANCE_USD ?? 1);
    const b = await this.balance();
    // Fail closed (spec v2: $0 cost): if the balance can't be read we don't call the gateway at all.
    if (b === null) throw new ProviderError("budget", "AI Gateway credit balance is unavailable; skipping the gateway.");
    if (b < min) throw new ProviderError("budget", `AI Gateway credit is below the $${min} reserve.`);
  }

  async complete(req: CompletionRequest) {
    const token = await resolveToken();
    if (!token) throw new ProviderError("not_configured", "No AI Gateway credentials.");
    const res = await openAiCompatibleChat({ baseUrl: this.baseUrl, token, models: gatewayModels(), req, label: "AI Gateway" });
    if (creditCache) creditCache.at = 0; // re-read the balance soon after spending
    return res;
  }

  recordUse() { /* the gateway's own balance is the source of truth */ }
}
