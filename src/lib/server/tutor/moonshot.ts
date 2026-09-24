import "server-only";
import { hit, peek, refund, scale } from "../limits";
import { ProviderError, openAiCompatibleChat, type CompletionRequest, type CompletionResult, type TutorProvider } from "./provider";
import { DAY } from "../util";

/**
 * Moonshot / Kimi Open Platform (China region, OpenAI-compatible), the platform meant for self-built apps.
 * Key: KIMI_API_KEY (server-only env var).
 *
 * HARD $0 GUARD. The account runs on a free voucher; real money (cash_balance) must never be spent:
 * - Before every model call we read GET /users/me/balance (cached 60 s, minus what we've spent or reserved since).
 * - We proceed only if voucher_balance >= reserve (TUTOR_MOONSHOT_MIN_VOUCHER_CNY, default ¥0.50) PLUS the
 *   request's worst-case cost (every input token at the uncached price + the full max_tokens output).
 * - cash_balance is ignored on purpose: a low voucher means "free credit used up" even if cash is available.
 * - If the balance can't be read or parsed, we FAIL CLOSED: no model call.
 * The reserve covers the small gap between our estimate and the platform's billing.
 */
export const MOONSHOT_DEFAULT_MODEL = "kimi-k2.6";
const num = (v: string | undefined, d: number) => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) ? n : d; };

export function moonshotPricing() {
  return {
    inPerM: num(process.env.MOONSHOT_PRICE_IN_PER_M_CNY, 6.5), // kimi-k2.6, cache miss, ¥ per 1M tokens (2026-09)
    outPerM: num(process.env.MOONSHOT_PRICE_OUT_PER_M_CNY, 27), // ¥ per 1M output tokens
    reserve: num(process.env.TUTOR_MOONSHOT_MIN_VOUCHER_CNY, 0.5),
  };
}

/** Conservative token estimate (≈3 chars/token; real English/code is closer to 4) plus per-message overhead. */
export function estimateInputTokens(req: Pick<CompletionRequest, "messages">) {
  return req.messages.reduce((n, m) => n + Math.ceil(m.content.length / 3) + 8, 16);
}
export function worstCaseCostCny(req: Pick<CompletionRequest, "messages" | "maxOutputTokens">) {
  const p = moonshotPricing();
  return (estimateInputTokens(req) * p.inPerM + req.maxOutputTokens * p.outPerM) / 1_000_000;
}
export function actualCostCny(r: Pick<CompletionResult, "inputTokens" | "outputTokens">) {
  const p = moonshotPricing();
  return (r.inputTokens * p.inPerM + r.outputTokens * p.outPerM) / 1_000_000;
}

type Balance = { voucher: number; cash: number };
let cache: { at: number; balance: Balance | null } | null = null;
let spentSinceFetch = 0;
let reserved = 0;
export function __resetMoonshot() { cache = null; spentSinceFetch = 0; reserved = 0; }

export class MoonshotProvider implements TutorProvider {
  readonly id = "moonshot";
  private baseUrl = (process.env.MOONSHOT_BASE_URL || "https://api.moonshot.cn/v1").replace(/\/$/, "");
  private dailyCap() { return Math.max(0, Math.floor(num(process.env.TUTOR_KIMI_DAILY_LIMIT, 40) * scale())); }
  private rpm() { return Math.max(1, Math.floor(num(process.env.TUTOR_MOONSHOT_RPM, 3) * scale())); }
  model() { return (process.env.MOONSHOT_MODEL || MOONSHOT_DEFAULT_MODEL).trim(); }

  configured() { return !!process.env.KIMI_API_KEY; }

  /** Voucher/cash balance in CNY, cached 60 s. null = couldn't read it (callers fail closed). */
  async balance(): Promise<Balance | null> {
    if (cache && Date.now() - cache.at < 60_000) return cache.balance;
    let balance: Balance | null = null;
    try {
      const res = await fetch(`${this.baseUrl}/users/me/balance`, { headers: { Authorization: `Bearer ${process.env.KIMI_API_KEY}` }, signal: AbortSignal.timeout(5000), cache: "no-store" });
      if (res.ok) {
        const j = (await res.json()) as { status?: boolean; data?: { voucher_balance?: unknown; cash_balance?: unknown } };
        const voucher = Number(j?.data?.voucher_balance);
        const cash = Number(j?.data?.cash_balance);
        if (j?.status !== false && j?.data && Number.isFinite(voucher) && Number.isFinite(cash)) balance = { voucher, cash };
      }
    } catch { balance = null; }
    cache = { at: Date.now(), balance };
    spentSinceFetch = 0;
    return balance;
  }

  /** Throws unless the free voucher safely covers this request. Never considers cash_balance. */
  async guard(req?: Pick<CompletionRequest, "messages" | "maxOutputTokens">) {
    const b = await this.balance();
    if (!b) throw new ProviderError("credit_check", "Couldn't verify the free tutor credit, so the tutor is paused.");
    const { reserve } = moonshotPricing();
    const available = b.voucher - spentSinceFetch - reserved;
    const need = reserve + (req ? worstCaseCostCny(req) : 0);
    if (available < need) throw new ProviderError("budget", "Free tutor credit (voucher) is below the reserve.");
    return worstCaseCostCny(req ?? { messages: [], maxOutputTokens: 0 });
  }

  async precheck(req?: CompletionRequest) {
    if (peek("moonshot:day", this.dailyCap(), DAY).remaining <= 0) throw new ProviderError("cap", "Moonshot daily cap reached.");
    if (peek("moonshot:min", this.rpm(), 60_000).remaining <= 0) throw new ProviderError("rate_limited", "Moonshot per-minute limit reached.");
    await this.guard(req);
  }

  async complete(req: CompletionRequest) {
    const token = process.env.KIMI_API_KEY;
    if (!token) throw new ProviderError("not_configured", "No Moonshot key.");
    // The hard guard runs again right before spending, and reserves the worst case while the call is in flight.
    const worst = await this.guard(req);
    if (!hit("moonshot:min", this.rpm(), 60_000).ok) throw new ProviderError("rate_limited", "Moonshot per-minute limit reached.");
    reserved += worst;
    try {
      const res = await openAiCompatibleChat({
        baseUrl: this.baseUrl, token, models: [this.model()], req, label: "Kimi (Moonshot)",
        // Non-thinking mode: fast and cheap. kimi-k2.6 requires temperature 0.6 in this mode.
        body: { thinking: { type: "disabled" } }, temperature: 0.6,
      });
      spentSinceFetch += actualCostCny(res);
      return res;
    } catch (e) {
      // A failed call may still have been billed for input; count the worst case to stay conservative.
      spentSinceFetch += worst;
      if (e instanceof ProviderError && e.kind === "rate_limited") refund("moonshot:min", 60_000);
      throw e;
    } finally {
      reserved = Math.max(0, reserved - worst);
    }
  }

  recordUse() { hit("moonshot:day", this.dailyCap(), DAY); }
}
