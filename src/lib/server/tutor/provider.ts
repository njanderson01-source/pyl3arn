/** Provider-neutral tutor interface. Model/provider choice is a server-side implementation detail, never a learner setting. */
export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }

export interface CompletionRequest {
  messages: ChatMessage[];
  maxOutputTokens: number;
  /** Opaque per-user id for provider-side abuse tracking (never an email/username). */
  user: string;
  timeoutMs: number;
}

export interface CompletionResult {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export type ProviderErrorKind = "not_configured" | "auth" | "quota" | "rate_limited" | "timeout" | "upstream";

export class ProviderError extends Error {
  constructor(public kind: ProviderErrorKind, message: string) { super(message); }
}

export interface TutorProvider {
  readonly id: string;
  /** Cheap, local check (no network): is this provider configured in this environment? */
  configured(): Promise<{ ok: true } | { ok: false; reason: string }>;
  /** Worst-case USD cost of a request, used by the budget guard before calling. */
  maxCostUsd(inputChars: number, maxOutputTokens: number): number;
  complete(req: CompletionRequest): Promise<CompletionResult>;
}
