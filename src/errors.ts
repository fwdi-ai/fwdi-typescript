import type { ErrorCode } from "./types.js";

export enum CliExitCode {
  OK = 0,
  ERROR = 1,
  USAGE = 2,
  AUTH = 3,
  ENTITLEMENT = 4,
  NOT_FOUND = 5,
  CONFLICT = 6,
  RATE_LIMITED = 7,
  TRANSIENT = 8,
  TIMEOUT = 9,
  AWAITING_OWNER_AGREEMENT = 20,
}

const SECRET_RE =
  /(fwk_[A-Za-z0-9_-]{6,}|axk_[A-Za-z0-9_-]{6,}|fwsa_[A-Za-z0-9_-]{6,}|sk_[A-Za-z0-9_-]{10,}|Bearer\s+[A-Za-z0-9._-]{8,})/gi;

export function maskSecret(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 8) return "****";
  return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
}

export function redactSecrets(input: string): string {
  return input.replace(SECRET_RE, (match) => {
    if (match.toLowerCase().startsWith("bearer ")) {
      return "Bearer ****";
    }
    return maskSecret(match);
  });
}

export interface ForwardApiErrorOptions {
  statusCode: number;
  code: ErrorCode;
  message: string;
  requestId?: string | null;
  retryable: boolean;
  missingScope?: string | null;
  retryAfterSeconds?: number | null;
  detail?: unknown;
}

export class ForwardApiError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly requestId: string | null;
  readonly retryable: boolean;
  readonly missingScope: string | null;
  readonly retryAfterSeconds: number | null;
  readonly detail: unknown;

  constructor(opts: ForwardApiErrorOptions) {
    super(redactSecrets(opts.message));
    this.name = "ForwardApiError";
    this.statusCode = opts.statusCode;
    this.code = opts.code;
    this.requestId = opts.requestId ?? null;
    this.retryable = opts.retryable;
    this.missingScope = opts.missingScope ?? null;
    this.retryAfterSeconds = opts.retryAfterSeconds ?? null;
    this.detail = opts.detail;
  }

  get cliExitCode(): CliExitCode {
    if (this.statusCode === 401) return CliExitCode.AUTH;
    if (this.statusCode === 403 || this.statusCode === 421) return CliExitCode.ENTITLEMENT;
    if (this.statusCode === 404) return CliExitCode.NOT_FOUND;
    if (this.statusCode === 409 || this.statusCode === 412) {
      const detailCode =
        this.detail && typeof this.detail === "object" && "code" in (this.detail as Record<string, unknown>)
          ? String((this.detail as Record<string, unknown>).code ?? "")
          : "";
      if (
        this.code === "OWNER_AGREEMENT_REQUIRED" ||
        this.code === "ACTION_AGREEMENT_NOT_APPROVED" ||
        detailCode === "OWNER_AGREEMENT_REQUIRED" ||
        detailCode === "ACTION_AGREEMENT_NOT_APPROVED"
      ) {
        return CliExitCode.AWAITING_OWNER_AGREEMENT;
      }
      return CliExitCode.CONFLICT;
    }
    if (this.statusCode === 429) return CliExitCode.RATE_LIMITED;
    if (this.statusCode >= 500) return CliExitCode.TRANSIENT;
    if (this.statusCode === 400 || this.statusCode === 422) return CliExitCode.USAGE;
    return CliExitCode.ERROR;
  }
}

export async function parseApiError(response: Response): Promise<ForwardApiError> {
  const status = response.status;
  let requestId = response.headers.get("x-request-id") ?? null;
  const rawRetryAfter = response.headers.get("retry-after");
  let retryAfterSeconds: number | null = null;
  if (rawRetryAfter) {
    const parsed = Number(rawRetryAfter);
    if (Number.isFinite(parsed) && parsed >= 0) {
      retryAfterSeconds = parsed;
    }
  }

  let body: Record<string, unknown> | null = null;
  let rawText = "";
  try {
    rawText = await response.text();
    const parsedJson: unknown = JSON.parse(rawText);
    if (parsedJson && typeof parsedJson === "object" && !Array.isArray(parsedJson)) {
      body = parsedJson as Record<string, unknown>;
    }
  } catch {
    body = null;
  }

  let code: ErrorCode = "";
  let message = "";
  let retryable = status === 429 || status === 502 || status === 503 || status === 504;
  let missingScope: string | null = null;

  if (body) {
    if (typeof body.code === "string" && body.code.trim()) {
      code = body.code.trim();
    }
    if (typeof body.message === "string" && body.message.trim()) {
      message = body.message.trim();
    } else if (typeof body.detail === "string" && body.detail.trim()) {
      message = body.detail.trim();
    } else if (body.detail && typeof body.detail === "object" && !Array.isArray(body.detail)) {
      const nested = body.detail as Record<string, unknown>;
      if (!code && typeof nested.code === "string") code = nested.code.trim();
      if (typeof nested.message === "string") message = nested.message.trim();
    }
    if (typeof body.requestId === "string" && body.requestId.trim()) {
      requestId = body.requestId.trim();
    }
    if (typeof body.retryable === "boolean") {
      retryable = body.retryable;
    }
    if (typeof body.missingScope === "string" && body.missingScope.trim()) {
      missingScope = body.missingScope.trim();
    }
    if (retryAfterSeconds === null && typeof body.retryAfterSeconds === "number") {
      retryAfterSeconds = body.retryAfterSeconds;
    }
  }

  if (!code) {
    const fallbackCodes: Record<number, ErrorCode> = {
      400: "VALIDATION_ERROR",
      401: "AUTH_REQUIRED",
      403: "INSUFFICIENT_ROLE",
      404: "NOT_FOUND",
      409: "CONFLICT",
      412: "PRECONDITION_FAILED",
      421: "RESIDENCY_MISDIRECTED",
      422: "VALIDATION_ERROR",
      429: "RATE_LIMITED",
      503: "SERVICE_UNAVAILABLE",
    };
    code = fallbackCodes[status] ?? (status >= 500 ? "INTERNAL_ERROR" : "HTTP_ERROR");
  }
  if (!message) {
    message = rawText.slice(0, 300) || `HTTP ${status}`;
  }

  return new ForwardApiError({
    statusCode: status,
    code,
    message,
    requestId,
    retryable,
    missingScope,
    retryAfterSeconds,
    detail: body?.detail,
  });
}
