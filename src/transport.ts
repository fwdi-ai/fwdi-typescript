import type { FetchLike, TokenProvider } from "./auth.js";
import { parseApiError } from "./errors.js";
import type { PaginationMeta, RequestOptions } from "./types.js";

export type SleepFn = (ms: number) => Promise<void>;

export const SDK_USER_AGENT = "fwdi-sdk-typescript/0.4.2";
export const TARGET_REGION_HEADER = "X-Fwdi-Target-Region";
export const EXECUTION_REGION_HEADER = "X-Fwdi-Execution-Region";
export const RESIDENCY_MODE_HEADER = "X-Fwdi-Residency-Mode";

export interface ResidencyAuditHeaders {
  executionRegion: string | null;
  residencyMode: string | null;
}

export interface TransportConfig {
  baseUrl: string;
  audience: string;
  tokenProvider?: TokenProvider;
  orgId?: string;
  actForOrg?: string;
  actionRequestId?: string;
  targetRegion?: string;
  maxAttempts?: number;
  fetch?: FetchLike;
  sleep?: SleepFn;
}

export interface HttpRequestParams extends RequestOptions {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  query?: Record<string, string | number | boolean | string[] | undefined>;
  body?: unknown;
  rawBody?: BodyInit;
  idempotent?: boolean;
}

const defaultSleep: SleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function generateIdempotencyKey(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) {
    return `fwdi-${g.crypto.randomUUID()}`;
  }
  return `fwdi-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export class ForwardHttpTransport {
  readonly baseUrl: string;
  readonly audience: string;
  private readonly tokenProvider?: TokenProvider;
  private readonly orgId?: string;
  private actForOrg?: string;
  private actionRequestId?: string;
  private targetRegion?: string;
  private _lastResidencyHeaders: ResidencyAuditHeaders = { executionRegion: null, residencyMode: null };
  private readonly maxAttempts: number;
  private readonly fetchImpl: FetchLike;
  private readonly sleepFn: SleepFn;

  constructor(cfg: TransportConfig) {
    this.baseUrl = cfg.baseUrl.replace(/\/+$/, "");
    this.audience = cfg.audience.replace(/\/+$/, "");
    this.tokenProvider = cfg.tokenProvider;
    this.orgId = cfg.orgId?.trim() || undefined;
    this.actForOrg = cfg.actForOrg?.trim() || undefined;
    this.actionRequestId = cfg.actionRequestId?.trim() || undefined;
    this.targetRegion = cfg.targetRegion?.trim() || undefined;
    this.maxAttempts = cfg.maxAttempts ?? 3;
    this.fetchImpl = cfg.fetch ?? globalThis.fetch.bind(globalThis);
    this.sleepFn = cfg.sleep ?? defaultSleep;
  }

  get lastResidencyHeaders(): ResidencyAuditHeaders {
    return { ...this._lastResidencyHeaders };
  }

  setTargetRegion(targetRegion?: string): void {
    this.targetRegion = targetRegion?.trim() || undefined;
  }

  setActingFor(ownerOrgId?: string, actionRequestId?: string): void {
    this.actForOrg = ownerOrgId?.trim() || undefined;
    this.actionRequestId = actionRequestId?.trim() || undefined;
  }

  private buildUrl(path: string, query?: HttpRequestParams["query"]): string {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${cleanPath}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const item of value) {
            url.searchParams.append(key, item);
          }
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  async requestRaw(params: HttpRequestParams): Promise<Response> {
    const method = params.method;
    const url = this.buildUrl(params.path, params.query);
    const canRetry = method === "GET" || method === "PUT" || method === "DELETE" || Boolean(params.idempotent);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": SDK_USER_AGENT,
      ...(params.headers ?? {}),
    };
    if (this.orgId) {
      headers["X-Organization-Id"] = this.orgId;
    }
    if (this.targetRegion && !Object.keys(headers).some((k) => k.toLowerCase() === "x-fwdi-target-region")) {
      headers[TARGET_REGION_HEADER] = this.targetRegion;
    }
    const effectiveActFor = params.actForOrg?.trim() || this.actForOrg;
    if (effectiveActFor) {
      headers["X-Fwdi-Act-For-Org"] = effectiveActFor;
    }
    const effectiveActionReq = params.actionRequestId?.trim() || this.actionRequestId;
    if (effectiveActionReq) {
      headers["X-Fwdi-Action-Request-Id"] = effectiveActionReq;
    }
    if (params.ifMatch) {
      headers["If-Match"] = params.ifMatch;
    }
    if (params.idempotent) {
      const hasKey = Object.keys(headers).some((k) => k.toLowerCase() === "idempotency-key");
      if (!hasKey) {
        headers["Idempotency-Key"] = params.idempotencyKey ?? generateIdempotencyKey();
      }
    } else if (params.idempotencyKey) {
      headers["Idempotency-Key"] = params.idempotencyKey;
    }

    let requestBody: BodyInit | undefined;
    if (params.rawBody !== undefined) {
      requestBody = params.rawBody;
    } else if (params.body !== undefined) {
      const hasContentType = Object.keys(headers).some((k) => k.toLowerCase() === "content-type");
      if (!hasContentType) {
        headers["Content-Type"] = "application/json";
      }
      requestBody = JSON.stringify(params.body);
    } else if (method === "POST" || method === "PUT" || method === "PATCH") {
      const hasContentLength = Object.keys(headers).some((k) => k.toLowerCase() === "content-length");
      if (!hasContentLength) {
        headers["Content-Length"] = "0";
      }
    }

    let refreshedToken = false;
    let attempt = 0;

    while (true) {
      attempt += 1;
      if (this.tokenProvider) {
        const token = await this.tokenProvider.getToken(this.audience, refreshedToken);
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }

      const resp = await this.fetchImpl(url, {
        method,
        headers,
        body: requestBody,
        signal: params.signal,
      });

      const execReg = resp.headers.get(EXECUTION_REGION_HEADER);
      const resMode = resp.headers.get(RESIDENCY_MODE_HEADER);
      if (execReg || resMode) {
        this._lastResidencyHeaders = {
          executionRegion: execReg,
          residencyMode: resMode,
        };
      }

      if (resp.ok) {
        return resp;
      }

      if (resp.status === 401 && this.tokenProvider && !refreshedToken && attempt < this.maxAttempts) {
        refreshedToken = true;
        continue;
      }

      const err = await parseApiError(resp);
      const isTransientStatus =
        resp.status === 429 || resp.status === 502 || resp.status === 503 || resp.status === 504;
      if (canRetry && err.retryable && isTransientStatus && attempt < this.maxAttempts) {
        const delayMs =
          err.retryAfterSeconds !== null
            ? Math.max(0, err.retryAfterSeconds * 1000)
            : Math.min(500 * 2 ** (attempt - 1), 10_000);
        await this.sleepFn(delayMs);
        continue;
      }
      throw err;
    }
  }

  async requestJson<T>(params: HttpRequestParams): Promise<{ data: T; response: Response }> {
    const response = await this.requestRaw(params);
    if (response.status === 204) {
      return { data: {} as T, response };
    }
    const data = (await response.json()) as T;
    return { data, response };
  }

  async requestText(params: HttpRequestParams): Promise<{ data: string; response: Response }> {
    const response = await this.requestRaw({
      ...params,
      headers: { Accept: "text/plain", ...(params.headers ?? {}) },
    });
    const data = await response.text();
    return { data, response };
  }

  async requestBytes(params: HttpRequestParams): Promise<{ data: Uint8Array; response: Response }> {
    const response = await this.requestRaw({
      ...params,
      headers: { Accept: "*/*", ...(params.headers ?? {}) },
    });
    const buffer = await response.arrayBuffer();
    return { data: new Uint8Array(buffer), response };
  }

  /** Stream a large response body without buffering the entire file in memory. */
  async downloadStream(params: HttpRequestParams): Promise<{
    stream: ReadableStream<Uint8Array>;
    contentType: string;
    contentLength: number | null;
    response: Response;
  }> {
    const response = await this.requestRaw({
      ...params,
      headers: { Accept: "*/*", ...(params.headers ?? {}) },
    });
    if (!response.body) {
      throw new Error(`Empty response body for streaming download ${params.path}`);
    }
    const rawLen = response.headers.get("content-length");
    const parsedLen = rawLen !== null && /^\d+$/.test(rawLen.trim()) ? Number(rawLen.trim()) : null;
    return {
      stream: response.body,
      contentType: response.headers.get("content-type") ?? "application/octet-stream",
      contentLength: parsedLen,
      response,
    };
  }

  /** Upload a streaming or binary payload (`ReadableStream`, `Uint8Array`, `Blob`, or `FormData`). */
  async uploadStream<T = Record<string, unknown>>(
    params: Omit<HttpRequestParams, "body" | "rawBody"> & { body: BodyInit },
  ): Promise<{ data: T; response: Response }> {
    const response = await this.requestRaw({
      ...params,
      rawBody: params.body,
    });
    if (response.status === 204) {
      return { data: {} as T, response };
    }
    const ctype = response.headers.get("content-type") ?? "";
    const data = (ctype.includes("json") ? await response.json() : await response.text()) as T;
    return { data, response };
  }

  async *paginateCursor<T>(
    path: string,
    itemsKey: string,
    opts?: { limit?: number; query?: HttpRequestParams["query"]; signal?: AbortSignal },
  ): AsyncGenerator<{ items: T[]; page: number }, void, void> {
    let cursor: string | null = null;
    let page = 0;
    while (true) {
      const query: HttpRequestParams["query"] = {
        ...(opts?.query ?? {}),
        limit: opts?.limit ?? 50,
        ...(cursor ? { after: cursor } : {}),
      };
      const resp: { data: Record<string, unknown> & PaginationMeta; response: Response } = await this.requestJson<
        Record<string, unknown> & PaginationMeta
      >({
        method: "GET",
        path,
        query,
        signal: opts?.signal,
      });
      const { data } = resp;
      page += 1;
      const rawItems = data[itemsKey];
      const items = Array.isArray(rawItems) ? (rawItems as T[]) : [];
      yield { items, page };
      if (!data.hasMore || typeof data.nextCursor !== "string" || !data.nextCursor) {
        break;
      }
      cursor = data.nextCursor;
    }
  }

  async waitForLifecycle<T extends { status?: string | null; observedState?: string | null }>(
    path: string,
    opts?: {
      terminalStates?: string[];
      awaitingHumanStates?: string[];
      maxPolls?: number;
      timeoutMs?: number;
      signal?: AbortSignal;
    },
  ): Promise<{ resource: T; polls: number; awaitingHuman: boolean }> {
    const terminal = new Set(
      (opts?.terminalStates ?? ["running", "succeeded", "completed", "failed", "cancelled", "canceled", "deleted"]).map(
        (s) => s.toLowerCase(),
      ),
    );
    const awaitingHumanSet = new Set(
      (opts?.awaitingHumanStates ?? ["awaiting_approval", "interrupted", "waiting_for_approval"]).map((s) =>
        s.toLowerCase(),
      ),
    );
    const maxPolls = opts?.maxPolls ?? 60;
    const deadline = opts?.timeoutMs !== undefined ? Date.now() + opts.timeoutMs : undefined;
    let polls = 0;
    while (polls < maxPolls) {
      if (deadline !== undefined && Date.now() > deadline) {
        throw new Error(`Timed out waiting for ${path} after ${opts?.timeoutMs}ms (${polls} polls).`);
      }
      polls += 1;
      const result: { data: T; response: Response } = await this.requestJson<T>({
        method: "GET",
        path,
        signal: opts?.signal,
      });
      const currentStatus = String(result.data.status ?? result.data.observedState ?? "")
        .trim()
        .toLowerCase();
      if (awaitingHumanSet.has(currentStatus)) {
        return { resource: result.data, polls, awaitingHuman: true };
      }
      if (terminal.has(currentStatus)) {
        return { resource: result.data, polls, awaitingHuman: false };
      }
      const rawPollAfter = result.response.headers.get("x-poll-after");
      const pollSec = rawPollAfter ? Number(rawPollAfter) : 1;
      const delayMs = Number.isFinite(pollSec) && pollSec >= 0 ? pollSec * 1000 : 1000;
      await this.sleepFn(delayMs);
    }
    throw new Error(`Resource ${path} did not reach a terminal state after ${maxPolls} polls.`);
  }

  async *streamSSE<T>(params: HttpRequestParams): AsyncGenerator<T, void, void> {
    const resp = await this.requestRaw({
      ...params,
      headers: { Accept: "text/event-stream", ...(params.headers ?? {}) },
    });
    if (!resp.body) return;
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") {
            if (payload === "[DONE]") return;
            continue;
          }
          const parsed = JSON.parse(payload) as Record<string, unknown>;
          if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
            const errObj = parsed.error as Record<string, unknown>;
            const msg = typeof errObj === "string" ? errObj : String(errObj.message ?? "Mid-stream error");
            throw new Error(`SSE stream error: ${msg}`);
          }
          yield parsed as T;
        }
      }
    } finally {
      try {
        await reader.cancel();
      } catch {
        // Ignore cancel errors on already-closed streams.
      }
      reader.releaseLock();
    }
  }
}
