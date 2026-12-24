import { ForwardApiError, parseApiError } from "./errors.js";

export const DEFAULT_AUTH_URL = "https://auth.fwdi.ai";
export const OAUTH_TOKEN_EXCHANGE_GRANT = "urn:ietf:params:oauth:grant-type:token-exchange";
export const JWT_TOKEN_TYPE_URI = "urn:ietf:params:oauth:token-type:jwt";
export const DEFAULT_K8S_SA_TOKEN_PATH = "/var/run/secrets/kubernetes.io/serviceaccount/token";

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface TokenProvider {
  getToken(audience: string, forceRefresh?: boolean): Promise<string>;
}

export interface ServiceAccountAuthOptions {
  clientId: string;
  clientSecret?: string;
  oidcProvider?: "github_actions" | "kubernetes";
  subjectToken?: string | (() => Promise<string>);
  subjectTokenPath?: string;
  authUrl?: string;
  scopes?: string[];
  fetch?: FetchLike;
}

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

async function fetchGithubActionsOidcToken(audience: string, fetchImpl: FetchLike): Promise<string> {
  const reqUrl = (typeof process !== "undefined" ? process.env?.ACTIONS_ID_TOKEN_REQUEST_URL : undefined)?.trim();
  const reqToken = (typeof process !== "undefined" ? process.env?.ACTIONS_ID_TOKEN_REQUEST_TOKEN : undefined)?.trim();
  if (!reqUrl || !reqToken) {
    throw new Error(
      "GitHub Actions OIDC environment missing ACTIONS_ID_TOKEN_REQUEST_URL / ACTIONS_ID_TOKEN_REQUEST_TOKEN.",
    );
  }
  const sep = reqUrl.includes("?") ? "&" : "?";
  const url = `${reqUrl}${sep}audience=${encodeURIComponent(audience)}`;
  const resp = await fetchImpl(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${reqToken}`, Accept: "application/json" },
  });
  if (!resp.ok) {
    throw await parseApiError(resp);
  }
  const data = (await resp.json()) as { value?: string };
  if (!data?.value) {
    throw new Error("GitHub Actions OIDC endpoint returned an empty token.");
  }
  return data.value.trim();
}

async function readKubernetesServiceAccountToken(tokenPath: string): Promise<string> {
  let raw: string;
  try {
    const fsPromises = await import("node:fs/promises");
    raw = await fsPromises.readFile(tokenPath, "utf8");
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && (err as { code?: string }).code === "ENOENT") {
      throw new Error(`Kubernetes ServiceAccount token file not found: ${tokenPath}`);
    }
    throw new Error(
      `Failed reading Kubernetes ServiceAccount token from ${tokenPath} (pass \`subjectToken\` explicitly in browser/edge runtimes): ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }
  const token = raw.trim();
  if (!token) {
    throw new Error(`Kubernetes ServiceAccount token file is empty: ${tokenPath}`);
  }
  return token;
}

export class StaticBearerTokenProvider implements TokenProvider {
  private readonly token: string;

  constructor(token: string) {
    this.token = token.trim();
  }

  async getToken(): Promise<string> {
    return this.token;
  }
}

export class ServiceAccountTokenProvider implements TokenProvider {
  readonly clientId: string;
  readonly authUrl: string;
  readonly oidcProvider?: "github_actions" | "kubernetes";
  readonly scopes: readonly string[];

  private readonly clientSecret?: string;
  private readonly subjectToken?: string | (() => Promise<string>);
  private readonly subjectTokenPath?: string;
  private readonly fetchImpl: FetchLike;
  private readonly cache = new Map<string, CachedToken>();
  private readonly inflight = new Map<string, Promise<string>>();

  constructor(opts: ServiceAccountAuthOptions) {
    const cleanId = opts.clientId.trim();
    if (!cleanId) {
      throw new Error("clientId is required for ServiceAccountTokenProvider.");
    }
    this.clientId = cleanId;
    this.clientSecret = opts.clientSecret?.trim() || undefined;
    this.oidcProvider = opts.oidcProvider;
    this.subjectToken = opts.subjectToken;
    this.subjectTokenPath = opts.subjectTokenPath?.trim() || undefined;
    this.authUrl = (opts.authUrl ?? DEFAULT_AUTH_URL).replace(/\/+$/, "");
    this.scopes = (opts.scopes ?? []).map((s) => s.trim()).filter(Boolean);
    this.fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
  }

  private async resolveSubjectToken(): Promise<string> {
    if (typeof this.subjectToken === "function") {
      return (await this.subjectToken()).trim();
    }
    if (typeof this.subjectToken === "string" && this.subjectToken.trim()) {
      return this.subjectToken.trim();
    }
    if (this.subjectTokenPath) {
      return readKubernetesServiceAccountToken(this.subjectTokenPath);
    }
    if (this.oidcProvider === "github_actions") {
      return fetchGithubActionsOidcToken(this.authUrl, this.fetchImpl);
    }
    if (this.oidcProvider === "kubernetes") {
      return readKubernetesServiceAccountToken(DEFAULT_K8S_SA_TOKEN_PATH);
    }
    throw new Error("No clientSecret or subjectToken/oidcProvider configured for ServiceAccountTokenProvider.");
  }

  private async fetchAndCacheToken(aud: string): Promise<string> {
    const payload: Record<string, unknown> = this.clientSecret
      ? {
          grant_type: "client_credentials",
          client_id: this.clientId,
          client_secret: this.clientSecret,
          resource: aud,
        }
      : {
          grant_type: OAUTH_TOKEN_EXCHANGE_GRANT,
          client_id: this.clientId,
          subject_token: await this.resolveSubjectToken(),
          subject_token_type: JWT_TOKEN_TYPE_URI,
          resource: aud,
        };

    if (this.scopes.length > 0) {
      payload.scope = this.scopes.join(" ");
    }

    const resp = await this.fetchImpl(`${this.authUrl}/v1/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      throw await parseApiError(resp);
    }
    const data = (await resp.json()) as { access_token?: string; expires_in?: number };
    if (!data?.access_token) {
      throw new ForwardApiError({
        statusCode: 502,
        code: "INTERNAL_ERROR",
        message: "Token endpoint returned invalid payload.",
        retryable: true,
      });
    }
    const expiresInSec = typeof data.expires_in === "number" && data.expires_in > 0 ? data.expires_in : 900;
    const token = data.access_token.trim();
    this.cache.set(aud, {
      accessToken: token,
      expiresAtMs: Date.now() + Math.max(expiresInSec, 60) * 1000,
    });
    return token;
  }

  async getToken(audience: string, forceRefresh = false): Promise<string> {
    const aud = audience.trim().replace(/\/+$/, "");
    const now = Date.now();
    if (!forceRefresh) {
      const hit = this.cache.get(aud);
      if (hit && hit.expiresAtMs > now + 30_000) {
        return hit.accessToken;
      }
      const pending = this.inflight.get(aud);
      if (pending) {
        return pending;
      }
    }

    const promise = this.fetchAndCacheToken(aud).finally(() => {
      if (this.inflight.get(aud) === promise) {
        this.inflight.delete(aud);
      }
    });
    this.inflight.set(aud, promise);
    return promise;
  }
}
