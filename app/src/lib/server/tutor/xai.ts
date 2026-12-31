import "server-only";
import { ProviderError, openAiCompatibleChat, type CompletionRequest, type TutorProvider } from "./provider";

/**
 * xAI Grok, via the OpenAI-compatible Chat Completions API.
 * Key: XAI_API_KEY (server-only). Model: XAI_MODEL, default grok-4.3.
 * The key is never logged, returned to the browser, or included in error messages.
 */
export const XAI_DEFAULT_MODEL = "grok-4.3";
export const XAI_DEFAULT_BASE_URL = "https://api.x.ai/v1";

export class XaiProvider implements TutorProvider {
  readonly id = "xai";
  private baseUrl = (process.env.XAI_BASE_URL || XAI_DEFAULT_BASE_URL).replace(/\/$/, "");

  configured() { return !!process.env.XAI_API_KEY; }

  model() { return (process.env.XAI_MODEL || XAI_DEFAULT_MODEL).trim() || XAI_DEFAULT_MODEL; }

  async precheck() { /* credentials are checked locally; spend limits live in the shared tutor caps */ }

  async complete(req: CompletionRequest) {
    const token = process.env.XAI_API_KEY;
    if (!token) throw new ProviderError("not_configured", "No xAI key.");
    return openAiCompatibleChat({
      baseUrl: this.baseUrl,
      token,
      models: [this.model()],
      req,
      label: "Grok",
    });
  }

  recordUse() { /* shared per-IP and global caps already count the request */ }
}
