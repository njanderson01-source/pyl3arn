import "server-only";
import { hit, peek, scale } from "../limits";
import { ProviderError, openAiCompatibleChat, type CompletionRequest, type TutorProvider } from "./provider";
import { DAY } from "../util";

/**
 * Kimi Code (OpenAI-compatible endpoint of NJ's existing Kimi membership). Fallback only: used when the
 * AI Gateway is unavailable, errors, or its credit reserve is reached. Its own small daily cap protects NJ's
 * coding quota. The key is a server-only env var (KIMI_API_KEY) and never reaches the browser.
 */
export class KimiProvider implements TutorProvider {
  readonly id = "kimi";
  private baseUrl = (process.env.KIMI_BASE_URL || "https://api.kimi.com/coding/v1").replace(/\/$/, "");
  private dailyCap() { return Math.max(0, Math.floor(Number(process.env.TUTOR_KIMI_DAILY_LIMIT ?? 40) * scale())); }

  configured() { return !!process.env.KIMI_API_KEY; }

  async precheck() {
    if (peek("kimi:day", this.dailyCap(), DAY).remaining <= 0) throw new ProviderError("cap", "Kimi fallback daily cap reached.");
  }

  async complete(req: CompletionRequest) {
    const token = process.env.KIMI_API_KEY;
    if (!token) throw new ProviderError("not_configured", "No Kimi key.");
    const models = (process.env.KIMI_MODEL || "kimi-for-coding").split(",").map((s) => s.trim()).filter(Boolean);
    // Honest client identity (Kimi's terms forbid spoofing the User-Agent).
    return openAiCompatibleChat({ baseUrl: this.baseUrl, token, models, req, label: "Kimi", headers: { "User-Agent": "python-ai-tutor/1.0 (personal learning app)" } });
  }

  recordUse() { hit("kimi:day", this.dailyCap(), DAY); }
}
