import {
  DEFAULT_AUTH_URL,
  type FetchLike,
  ServiceAccountTokenProvider,
  StaticBearerTokenProvider,
  type TokenProvider,
} from "./auth.js";
import { ForwardHttpTransport, type SleepFn } from "./transport.js";
import type {
  AgentDelegateRequest,
  AgentRunRecord,
  BatchJobListResponse,
  BatchJobRecord,
  ChatCompletionChunk,
  ChatCompletionRequest,
  ChatCompletionResponse,
  CreateDeploymentRequest,
  DeploymentListResponse,
  DeploymentRecord,
  FederationRuleRecord,
  ModelRecord,
  RequestOptions,
  ServiceAccountRecord,
  UpdateDeploymentRequest,
} from "./types.js";

export const DEFAULT_API_BASE_URL = "https://api.fwdi.ai";
export const DEFAULT_GRID_BASE_URL = "https://bff.fwdi.ai";

export interface ForwardClientOptions {
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
  oidcProvider?: "github_actions" | "kubernetes";
  subjectToken?: string | (() => Promise<string>);
  tokenProvider?: TokenProvider;
  baseUrl?: string;
  gridBaseUrl?: string;
  authUrl?: string;
  orgId?: string;
  scopes?: string[];
  maxAttempts?: number;
  fetch?: FetchLike;
  sleep?: SleepFn;
}

export class ForwardClient {
  readonly baseUrl: string;
  readonly gridBaseUrl: string;
  readonly authUrl: string;
  readonly orgId?: string;

  readonly apiTransport: ForwardHttpTransport;
  readonly gridTransport: ForwardHttpTransport;
  readonly authTransport: ForwardHttpTransport;

  constructor(opts: ForwardClientOptions = {}) {
    const env = typeof process !== "undefined" ? process.env : undefined;
    this.baseUrl = (opts.baseUrl ?? env?.FWDI_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/+$/, "");
    this.gridBaseUrl = (
      opts.gridBaseUrl ??
      env?.FWDI_GRID_URL ??
      (this.baseUrl.includes("test.") ? "https://bff.test.fwdi.ai" : DEFAULT_GRID_BASE_URL)
    ).replace(/\/+$/, "");
    this.authUrl = (
      opts.authUrl ??
      env?.FWDI_AUTH_URL ??
      (this.baseUrl.includes("test.") ? "https://auth.test.fwdi.ai" : DEFAULT_AUTH_URL)
    ).replace(/\/+$/, "");
    this.orgId = opts.orgId ?? env?.FWDI_ORG_ID;

    let provider = opts.tokenProvider;
    const clientId = opts.clientId ?? env?.FWDI_CLIENT_ID;
    const clientSecret = opts.clientSecret ?? env?.FWDI_CLIENT_SECRET;
    if (!provider && clientId && (clientSecret || opts.oidcProvider || opts.subjectToken)) {
      provider = new ServiceAccountTokenProvider({
        clientId,
        clientSecret,
        oidcProvider: opts.oidcProvider,
        subjectToken: opts.subjectToken,
        authUrl: this.authUrl,
        scopes: opts.scopes,
        fetch: opts.fetch,
      });
    } else if (!provider) {
      const apiKey = opts.apiKey ?? env?.FWDI_API_KEY ?? env?.FORWARD_API_KEY;
      if (apiKey) {
        provider = new StaticBearerTokenProvider(apiKey);
      }
    }

    this.apiTransport = new ForwardHttpTransport({
      baseUrl: this.baseUrl,
      audience: this.baseUrl,
      tokenProvider: provider,
      orgId: this.orgId,
      maxAttempts: opts.maxAttempts,
      fetch: opts.fetch,
      sleep: opts.sleep,
    });
    this.gridTransport = new ForwardHttpTransport({
      baseUrl: this.gridBaseUrl,
      audience: this.gridBaseUrl,
      tokenProvider: provider,
      orgId: this.orgId,
      maxAttempts: opts.maxAttempts,
      fetch: opts.fetch,
      sleep: opts.sleep,
    });
    this.authTransport = new ForwardHttpTransport({
      baseUrl: this.authUrl,
      audience: this.authUrl,
      tokenProvider: provider,
      orgId: this.orgId,
      maxAttempts: opts.maxAttempts,
      fetch: opts.fetch,
      sleep: opts.sleep,
    });
  }

  get inference() {
    const api = this.apiTransport;
    return {
      models: {
        list: async (opts?: RequestOptions): Promise<{ data: ModelRecord[] }> => {
          const { data } = await api.requestJson<{ data: ModelRecord[] }>({
            method: "GET",
            path: "/v1/models",
            ...opts,
          });
          return data;
        },
      },
      chat: {
        completions: {
          create: async (req: ChatCompletionRequest, opts?: RequestOptions): Promise<ChatCompletionResponse> => {
            const { data } = await api.requestJson<ChatCompletionResponse>({
              method: "POST",
              path: "/v1/chat/completions",
              body: { ...req, stream: false },
              ...opts,
            });
            return data;
          },
          stream: (req: ChatCompletionRequest, opts?: RequestOptions): AsyncGenerator<ChatCompletionChunk> =>
            api.streamSSE<ChatCompletionChunk>({
              method: "POST",
              path: "/v1/chat/completions",
              body: { ...req, stream: true },
              ...opts,
            }),
        },
      },
    };
  }

  get deployments() {
    const grid = this.gridTransport;
    return {
      list: async (
        params?: { externalId?: string; labels?: Record<string, string>; limit?: number; after?: string },
        opts?: RequestOptions,
      ): Promise<DeploymentListResponse> => {
        const labelFilters = params?.labels
          ? Object.entries(params.labels).map(([k, v]) => `${k}=${v}`)
          : undefined;
        const { data } = await grid.requestJson<DeploymentListResponse>({
          method: "GET",
          path: "/v1/deployments",
          query: {
            externalId: params?.externalId,
            label: labelFilters,
            limit: params?.limit,
            after: params?.after,
          },
          ...opts,
        });
        return data;
      },
      iterate: async function* (
        params?: { externalId?: string; labels?: Record<string, string>; limit?: number },
        opts?: RequestOptions,
      ): AsyncGenerator<DeploymentRecord, void, void> {
        const labelFilters = params?.labels
          ? Object.entries(params.labels).map(([k, v]) => `${k}=${v}`)
          : undefined;
        for await (const { items } of grid.paginateCursor<DeploymentRecord>("/v1/deployments", "deployments", {
          limit: params?.limit ?? 50,
          query: { externalId: params?.externalId, label: labelFilters },
          signal: opts?.signal,
        })) {
          for (const item of items) {
            yield item;
          }
        }
      },
      get: async (deploymentId: string, opts?: RequestOptions): Promise<DeploymentRecord> => {
        const { data } = await grid.requestJson<DeploymentRecord>({
          method: "GET",
          path: `/v1/deployments/${encodeURIComponent(deploymentId)}`,
          ...opts,
        });
        return data;
      },
      create: async (req: CreateDeploymentRequest, opts?: RequestOptions): Promise<DeploymentRecord> => {
        const { data } = await grid.requestJson<DeploymentRecord>({
          method: "POST",
          path: "/v1/deployments",
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      update: async (
        deploymentId: string,
        req: UpdateDeploymentRequest,
        opts?: RequestOptions,
      ): Promise<DeploymentRecord> => {
        const { data } = await grid.requestJson<DeploymentRecord>({
          method: "PATCH",
          path: `/v1/deployments/${encodeURIComponent(deploymentId)}`,
          body: req,
          ...opts,
        });
        return data;
      },
      delete: async (deploymentId: string, opts?: RequestOptions): Promise<{ status: string }> => {
        const { data } = await grid.requestJson<{ status: string }>({
          method: "DELETE",
          path: `/v1/deployments/${encodeURIComponent(deploymentId)}`,
          ...opts,
        });
        return data;
      },
      reconcile: async (deploymentId: string, opts?: RequestOptions): Promise<DeploymentRecord> => {
        const { data } = await grid.requestJson<DeploymentRecord>({
          method: "POST",
          path: `/v1/deployments/${encodeURIComponent(deploymentId)}/reconcile`,
          ...opts,
        });
        return data;
      },
      wait: async (
        deploymentId: string,
        opts?: { terminalStates?: string[]; maxPolls?: number; signal?: AbortSignal },
      ): Promise<DeploymentRecord> => {
        const { resource } = await grid.waitForLifecycle<DeploymentRecord>(
          `/v1/deployments/${encodeURIComponent(deploymentId)}`,
          opts,
        );
        return resource;
      },
    };
  }

  get batches() {
    const grid = this.gridTransport;
    return {
      list: async (params?: { limit?: number; after?: string }, opts?: RequestOptions): Promise<BatchJobListResponse> => {
        const { data } = await grid.requestJson<BatchJobListResponse>({
          method: "GET",
          path: "/v1/batch/jobs",
          query: params,
          ...opts,
        });
        return data;
      },
      get: async (jobId: string, opts?: RequestOptions): Promise<BatchJobRecord> => {
        const { data } = await grid.requestJson<BatchJobRecord>({
          method: "GET",
          path: `/v1/batch/jobs/${encodeURIComponent(jobId)}`,
          ...opts,
        });
        return data;
      },
      cancel: async (jobId: string, opts?: RequestOptions): Promise<BatchJobRecord> => {
        const { data } = await grid.requestJson<BatchJobRecord>({
          method: "POST",
          path: `/v1/batch/jobs/${encodeURIComponent(jobId)}/cancel`,
          ...opts,
        });
        return data;
      },
    };
  }

  get agents() {
    const api = this.apiTransport;
    return {
      delegate: async (req: AgentDelegateRequest, opts?: RequestOptions): Promise<AgentRunRecord> => {
        const { data } = await api.requestJson<AgentRunRecord>({
          method: "POST",
          path: "/v1/agent/delegate",
          body: req,
          ...opts,
        });
        return data;
      },
      getRun: async (runId: string, opts?: RequestOptions): Promise<AgentRunRecord> => {
        const { data } = await api.requestJson<AgentRunRecord>({
          method: "GET",
          path: `/v1/agent/runs/${encodeURIComponent(runId)}`,
          ...opts,
        });
        return data;
      },
    };
  }

  get serviceAccounts() {
    const auth = this.authTransport;
    const defaultOrg = this.orgId;
    const resolveOrg = (orgId?: string): string => {
      const target = (orgId ?? defaultOrg ?? "").trim();
      if (!target) throw new Error("orgId is required for service account management.");
      return encodeURIComponent(target);
    };
    return {
      list: async (orgId?: string, opts?: RequestOptions): Promise<{ service_accounts: ServiceAccountRecord[] }> => {
        const { data } = await auth.requestJson<{ service_accounts: ServiceAccountRecord[] }>({
          method: "GET",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts`,
          ...opts,
        });
        return data;
      },
      create: async (
        req: {
          name: string;
          owner_contact: string;
          scopes: string[];
          description?: string;
          issue_initial_credential?: boolean;
          expires_in_days?: number;
        },
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<{ service_account: ServiceAccountRecord; client_secret?: string | null }> => {
        const { data } = await auth.requestJson<{
          service_account: ServiceAccountRecord;
          client_secret?: string | null;
        }>({
          method: "POST",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts`,
          body: req,
          ...opts,
        });
        return data;
      },
      addFederationRule: async (
        serviceAccountId: string,
        req: {
          name: string;
          provider: "github_actions" | "kubernetes" | "oidc";
          issuer: string;
          audience: string;
          subject_match: Record<string, unknown>;
        },
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<{ rule: FederationRuleRecord }> => {
        const { data } = await auth.requestJson<{ rule: FederationRuleRecord }>({
          method: "POST",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}/federation-rules`,
          body: req,
          ...opts,
        });
        return data;
      },
    };
  }
}
