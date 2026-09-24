import "server-only";
import { ProviderError, type CompletionRequest, type CompletionResult, type TutorProvider } from "./provider";

/**
 * Vercel AI Gateway adapter (OpenAI-compatible Chat Completions endpoint).
 *
 * Auth: on Vercel deployments the short-lived OIDC token (VERCEL_OIDC_TOKEN / x-vercel-oidc-token) is used
 * automatically, so no key exists anywhere in the client or the learner sandbox. AI_GATEWAY_API_KEY is an
 * optional server-side fallback for self-hosting. Only free-tier-eligible, low-cost models are listed.
 */

// USD per 1M tokens (input, output), from https://vercel.com/ai-gateway/models (checked 2026-09-24).
export const PRICES: Record<string, [number, number]> = {
  "spacexai/grok-4.1-fast-non-reasoning": [0.2, 0.5],
  "google/gemini-2.5-flash-lite": [0.1, 0.4],
  "openai/gpt-5.4-nano": [0.2, 1.25],
};
const UNKNOWN_PRICE: [number, number] = [3, 15]; // deliberately pessimistic for unlisted models

export const DEFAULT_MODELS = ["spacexai/grok-4.1-fast-non-reasoning", "google/gemini-2.5-flash-lite"];

export function gatewayModels(): string[] {
  const env = process.env.TUTOR_MODELS?.split(",").map((s) => s.trim()).filter(Boolean);
  return env?.length ? env : DEFAULT_MODELS;
}

const price = (model: string) => PRICES[model] ?? UNKNOWN_PRICE;
export const estimateCost = (model: string, inTok: number, outTok: number) => (inTok * price(model)[0] + outTok * price(model)[1]) / 1e6;

async function resolveToken(): Promise<string | null> {
  if (process.env.AI_GATEWAY_API_KEY) return process.env.AI_GATEWAY_API_KEY;
  // Only look for OIDC where it can exist (on Vercel, or after `vercel env pull`), so local runs never touch CLI credentials.
  if (!process.env.VERCEL && !process.env.VERCEL_OIDC_TOKEN) return null;
  try {
    const { getVercelOidcToken } = await import("@vercel/oidc");
    return await getVercelOidcToken();
  } catch {
    return null;
  }
}

export class GatewayProvider implements TutorProvider {
  readonly id = "vercel-ai-gateway";
  private baseUrl = (process.env.AI_GATEWAY_BASE_URL || "https://ai-gateway.vercel.sh/v1").replace(/\/$/, "");

  async configured() {
    if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL) return { ok: true as const };
    return { ok: false as const, reason: "AI Gateway credentials are not available in this environment (no Vercel OIDC token and no AI_GATEWAY_API_KEY)." };
  }

  maxCostUsd(inputChars: number, maxOutputTokens: number) {
    const inTok = Math.ceil(inputChars / 3); // conservative chars→tokens
    return Math.max(...gatewayModels().map((m) => estimateCost(m, inTok, maxOutputTokens)));
  }

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const token = await resolveToken();
    if (!token) throw new ProviderError("not_configured", "No AI Gateway credentials.");
    let lastError: ProviderError | null = null;
    for (const model of gatewayModels()) {
      let res: Response;
      try {
        res = await fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model, messages: req.messages, max_tokens: req.maxOutputTokens, temperature: 0.4, user: req.user, stream: false }),
          signal: AbortSignal.timeout(req.timeoutMs),
          cache: "no-store",
        });
      } catch (e) {
        const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
        lastError = new ProviderError(timeout ? "timeout" : "upstream", timeout ? "The tutor took too long to answer." : "Could not reach the AI service.");
        if (timeout) throw lastError;
        continue;
      }
      if (res.ok) {
        const data = (await res.json().catch(() => null)) as {
          model?: string; choices?: { message?: { content?: string } }[];
          usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
        } | null;
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (!text) { lastError = new ProviderError("upstream", "The AI service returned an empty answer."); continue; }
        const inTok = Number(data?.usage?.prompt_tokens ?? 0);
        const outTok = Number(data?.usage?.completion_tokens ?? 0);
        const reported = Number(data?.usage?.cost);
        const cost = Number.isFinite(reported) && reported > 0 ? reported : estimateCost(model, inTok || 2000, outTok || req.maxOutputTokens);
        return { text, model, inputTokens: inTok, outputTokens: outTok, costUsd: cost };
      }
      // Never log response bodies wholesale; they could echo request content.
      if (res.status === 401) throw new ProviderError("auth", "AI Gateway rejected the credentials.");
      if (res.status === 402) throw new ProviderError("quota", "The AI Gateway free credit for this month is used up.");
      if (res.status === 403) { lastError = new ProviderError("auth", "This model isn't available to this account (for example, not free-tier eligible)."); continue; }
      if (res.status === 429) { lastError = new ProviderError("rate_limited", "The AI service is busy right now."); continue; }
      lastError = new ProviderError("upstream", `The AI service returned an error (${res.status}).`);
    }
    throw lastError ?? new ProviderError("upstream", "No model available.");
  }
}
