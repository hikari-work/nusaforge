export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cachedTokens?: number;
  reasoningTokens?: number;
}

export interface RateLimitInfo {
  limitRequests?: number;
  remainingRequests?: number;
  resetRequests?: string;
  limitTokens?: number;
  remainingTokens?: number;
  resetTokens?: string;
  updatedAt: number;
}

export interface ChatResult {
  message: Message;
  usage?: TokenUsage;
  rateLimit?: RateLimitInfo;
}

export interface ModelInfo {
  id: string;
  contextLength?: number;
}

export class LLMClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey;
  }

  async listModels(): Promise<ModelInfo[]> {
    const headers: Record<string, string> = {};
    if (this.apiKey && this.apiKey !== "local") {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }
    const res = await fetch(`${this.baseUrl}/models`, {
      headers,
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) throw new Error(`LLM ${res.status}`);
    const data: any = await res.json();
    const list: any[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.models)
          ? data.models
          : [];
    return list
      .filter((m) => m && typeof m.id === "string")
      .map((m) => {
        const ctx = pickContextLength(m);
        return ctx ? { id: m.id as string, contextLength: ctx } : { id: m.id as string };
      });
  }

  async chat(model: string, messages: Message[], tools?: unknown[]): Promise<Message> {
    const { message } = await this.chatWithUsage(model, messages, tools);
    return message;
  }

  async chatWithUsage(
    model: string,
    messages: Message[],
    tools?: unknown[]
  ): Promise<ChatResult> {
    const body: Record<string, unknown> = { model, messages };
    if (tools && tools.length > 0) {
      body.tools = tools;
      body.tool_choice = "auto";
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.apiKey && this.apiKey !== "local") {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });

    const rateLimit = parseRateLimit(res.headers);

    if (!res.ok) {
      const text = await res.text();
      const retry = res.headers.get("retry-after");
      const retryNote = retry ? ` (retry-after: ${retry}s)` : "";
      throw new Error(`LLM ${res.status}${retryNote}: ${text.slice(0, 500)}`);
    }

    let data: any;
    try {
      data = await res.json();
    } catch {
      throw new Error("invalid JSON response from LLM");
    }

    if (data?.error) {
      throw new Error(`LLM error: ${data.error.message ?? JSON.stringify(data.error)}`);
    }

    const msg = data?.choices?.[0]?.message;
    if (!msg) throw new Error("empty choices from LLM");

    const out: Message = {
      role: msg.role ?? "assistant",
      content: msg.content ?? null,
    };
    if (Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
      out.tool_calls = msg.tool_calls;
    }

    const usage = parseUsage(data?.usage);
    return { message: out, usage, rateLimit };
  }
}

function pickContextLength(m: any): number | undefined {
  const candidates = [
    m.context_length,
    m.context_window,
    m.contextLength,
    m.contextWindow,
    m.max_context_length,
    m.max_input_tokens,
    m.max_model_len,
    m.limit?.context,
    m.top_provider?.context_length,
  ];
  for (const v of candidates) {
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return Math.floor(v);
  }
  return undefined;
}

function parseRateLimit(headers: Headers): RateLimitInfo | undefined {
  const limitRequests = firstIntHeader(headers, [
    "x-ratelimit-limit-requests",
    "anthropic-ratelimit-requests-limit",
    "x-ratelimit-limit",
  ]);
  const remainingRequests = firstIntHeader(headers, [
    "x-ratelimit-remaining-requests",
    "anthropic-ratelimit-requests-remaining",
    "x-ratelimit-remaining",
  ]);
  const resetRequests = firstStrHeader(headers, [
    "x-ratelimit-reset-requests",
    "anthropic-ratelimit-requests-reset",
    "x-ratelimit-reset",
  ]);

  const limitTokens = firstIntHeader(headers, [
    "x-ratelimit-limit-tokens",
    "anthropic-ratelimit-tokens-limit",
  ]);
  const remainingTokens = firstIntHeader(headers, [
    "x-ratelimit-remaining-tokens",
    "anthropic-ratelimit-tokens-remaining",
  ]);
  const resetTokens = firstStrHeader(headers, [
    "x-ratelimit-reset-tokens",
    "anthropic-ratelimit-tokens-reset",
  ]);

  if (
    limitRequests === undefined &&
    remainingRequests === undefined &&
    limitTokens === undefined &&
    remainingTokens === undefined
  ) {
    return undefined;
  }

  return {
    ...(limitRequests !== undefined ? { limitRequests } : {}),
    ...(remainingRequests !== undefined ? { remainingRequests } : {}),
    ...(resetRequests !== undefined ? { resetRequests } : {}),
    ...(limitTokens !== undefined ? { limitTokens } : {}),
    ...(remainingTokens !== undefined ? { remainingTokens } : {}),
    ...(resetTokens !== undefined ? { resetTokens } : {}),
    updatedAt: Date.now(),
  };
}

function firstIntHeader(headers: Headers, names: string[]): number | undefined {
  for (const name of names) {
    const raw = headers.get(name);
    if (raw !== null && raw.trim() !== "") {
      const n = Number(raw.trim());
      if (Number.isFinite(n) && n >= 0) return n;
    }
  }
  return undefined;
}

function firstStrHeader(headers: Headers, names: string[]): string | undefined {
  for (const name of names) {
    const raw = headers.get(name);
    if (raw !== null && raw.trim() !== "") return raw.trim();
  }
  return undefined;
}

function parseUsage(raw: any): TokenUsage | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const prompt = toNum(raw.prompt_tokens ?? raw.input_tokens);
  const completion = toNum(raw.completion_tokens ?? raw.output_tokens);
  const total =
    toNum(raw.total_tokens) ??
    (prompt !== undefined && completion !== undefined ? prompt + completion : undefined);

  if (prompt === undefined && completion === undefined && total === undefined) {
    return undefined;
  }

  const p = prompt ?? 0;
  const c = completion ?? 0;
  const t = total ?? p + c;
  const cached = toNum(raw.prompt_tokens_details?.cached_tokens ?? raw.cache_read_input_tokens);
  const reasoning = toNum(raw.completion_tokens_details?.reasoning_tokens);

  return {
    promptTokens: p,
    completionTokens: c,
    totalTokens: t,
    ...(cached !== undefined ? { cachedTokens: cached } : {}),
    ...(reasoning !== undefined ? { reasoningTokens: reasoning } : {}),
  };
}

function toNum(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined;
}
