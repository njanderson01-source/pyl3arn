/** Provider-neutral tutor interface. Model/provider choice is a server-side implementation detail, never a learner setting. */
export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }

export interface CompletionRequest {
  messages: ChatMessage[];
  maxOutputTokens: number;
  /** Opaque per-client id for provider-side abuse tracking (a hash, never personal data). */
  user: string;
  timeoutMs: number;
}

export interface CompletionResult { text: string; model: string; inputTokens: number; outputTokens: number }

export type ProviderErrorKind = "not_configured" | "auth" | "quota" | "rate_limited" | "timeout" | "upstream" | "budget" | "cap" | "credit_check";

export class ProviderError extends Error {
  constructor(public kind: ProviderErrorKind, message: string) { super(message); }
}

export interface TutorProvider {
  /** Stable, non-secret label (e.g. "gateway", "kimi"). */
  readonly id: string;
  /** Cheap local check (no network): are credentials present in this environment? */
  configured(): boolean;
  /** Called before each request; throws ProviderError("budget" | "cap") to skip this provider. */
  precheck(req?: CompletionRequest): Promise<void>;
  complete(req: CompletionRequest): Promise<CompletionResult>;
  /** Records a successful request against this provider's own caps. */
  recordUse(): void;
}

/** One OpenAI-compatible chat call with a model fallback list. */
export async function openAiCompatibleChat(opts: {
  baseUrl: string; token: string; models: string[]; req: CompletionRequest; headers?: Record<string, string>; label: string;
  /** Extra provider-specific body fields (e.g. Kimi's thinking switch). */
  body?: Record<string, unknown>;
  temperature?: number;
}): Promise<CompletionResult> {
  let lastError: ProviderError | null = null;
  for (const model of opts.models) {
    let res: Response;
    try {
      res = await fetch(`${opts.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.token}`, "Content-Type": "application/json", ...(opts.headers ?? {}) },
        body: JSON.stringify({ model, messages: opts.req.messages, max_tokens: opts.req.maxOutputTokens, temperature: opts.temperature ?? 0.4, user: opts.req.user, stream: false, ...(opts.body ?? {}) }),
        signal: AbortSignal.timeout(opts.req.timeoutMs),
        cache: "no-store",
      });
    } catch (e) {
      const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      lastError = new ProviderError(timeout ? "timeout" : "upstream", timeout ? `${opts.label} took too long to answer.` : `Could not reach ${opts.label}.`);
      if (timeout) throw lastError;
      continue;
    }
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as { model?: string; choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } } | null;
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (!text) { lastError = new ProviderError("upstream", `${opts.label} returned an empty answer.`); continue; }
      return { text, model, inputTokens: Number(data?.usage?.prompt_tokens ?? 0), outputTokens: Number(data?.usage?.completion_tokens ?? 0) };
    }
    // Never log response bodies wholesale; they could echo request content.
    if (res.status === 401) throw new ProviderError("auth", `${opts.label} rejected the credentials.`);
    if (res.status === 402) throw new ProviderError("quota", `${opts.label}: credit or quota used up.`);
    if (res.status === 403) { lastError = new ProviderError("auth", `${opts.label}: this model or client isn't allowed for this account.`); continue; }
    if (res.status === 429) { lastError = new ProviderError("rate_limited", `${opts.label} is busy or rate-limited.`); continue; }
    lastError = new ProviderError("upstream", res.status >= 500 ? `${opts.label} is temporarily unavailable.` : `${opts.label} returned an error (${res.status}).`);
  }
  throw lastError ?? new ProviderError("upstream", "No model available.");
}
