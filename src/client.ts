import {
  DEFAULT_AUTH_URL,
  type FetchLike,
  ServiceAccountTokenProvider,
  StaticBearerTokenProvider,
  type TokenProvider,
} from "./auth.js";
import {
  validateCidrAllowlist,
  validateComputePodCreateAllowlists,
  validateComputePodTunnelAllowlists,
} from "./cidr.js";
import { ForwardApiError, maskSecret, redactSecrets } from "./errors.js";
import {
  GeneratedOperationsClient,
  type CreateScheduledIdleWindowRequest,
  type ElasticYieldClusterPolicy,
  type ElasticYieldKillSwitchReceipt,
  type ElasticYieldReclaimReceipt,
  type GeneratedCallOptions,
  type ListScheduledIdleWindowsResponse,
  type ScheduledIdleWindow,
  type UpdateElasticYieldPolicyRequest,
} from "./generated/index.js";
import { ForwardHttpTransport, type SleepFn } from "./transport.js";
import type {
  AddFederationRuleRequest,
  AgentCatalogResponse,
  AgentDelegateRequest,
  AgentEstimateRequest,
  AgentEstimateResponse,
  AgentReceiptRecord,
  AgentResumeRequest,
  AgentRunListResponse,
  AgentRunRecord,
  ApiKeyCreateResponse,
  ApiKeyListResponse,
  ApiKeyRevokeResponse,
  ApiKeyRotateResponse,
  ApproveTrainingPlanRequest,
  AssignClusterApprovalMemberBody,
  AuditExportQuery,
  BatchJobListResponse,
  BatchJobRecord,
  ChatCompletionChunk,
  ChatCompletionRequest,
  ChatCompletionResponse,
  ClusterActionAuthorityResponse,
  ClusterActionRequest,
  ClusterActionRequestStatus,
  ClusterAddonsResponse,
  ClusterAuditLogsQuery,
  ClusterAuditLogsResponse,
  ClusterConnectionInfo,
  ClusterEventsResponse,
  ClusterHardwareFaultsQuery,
  ClusterHardwareFaultsResponse,
  ClusterHealthResponse,
  ClusterKubeconfigQuery,
  ClusterKubeconfigResponse,
  ClusterListResponse,
  ClusterMaintenanceWindow,
  CreateClusterActionRequestBody,
  CreateClusterMaintenanceWindowBody,
  DecideClusterActionRequestBody,
  GrantClusterCompanyApprovalBody,
  SharedClustersResponse,
  ClusterMaintenanceQuery,
  ClusterMaintenanceResponse,
  ClusterRecord,
  ClusterSlaQuery,
  ClusterSlaResponse,
  ComputeAllocationListResponse,
  ComputeAllocationRecord,
  ComputeExecRequest,
  ComputeExecResponse,
  ComputeLaunchRequest,
  ComputePodAvailabilityQuery,
  ComputePodAvailabilityResponse,
  ComputePodExecRequest,
  ComputePodExecResponse,
  ComputePodListQuery,
  ComputePodListResponse,
  ComputePodLogsQuery,
  ComputePodLogsResponse,
  ComputePodPortsResponse,
  ComputePodRecord,
  ComputePodSshTokenRequest,
  ComputePodSshTokenResponse,
  ComputePodTunnelListResponse,
  ComputePodTunnelRecord,
  ComputeSkuListResponse,
  ComputeSkuQuery,
  ComputeTerminateResponse,
  CreateApiKeyRequest,
  CreateBatchJobRequest,
  CreateComputePodRequest,
  CreateComputePodTunnelRequest,
  CreateDeploymentRequest,
  CreateFileBatchRequest,
  CreateSandboxNetworkRequest,
  CreateSandboxRequest,
  CreateSandboxTunnelRequest,
  CreateServiceAccountCredentialRequest,
  CreateServiceAccountCredentialResponse,
  CreateServiceAccountRequest,
  CreateServiceAccountResponse,
  CreateVolumeRequest,
  DeploymentListResponse,
  DeploymentRecord,
  EndpointHealthStatus,
  EvalLeaderboardQuery,
  EvalLeaderboardResponse,
  FederationRuleDeleteResponse,
  FederationRuleListResponse,
  FederationRuleRecord,
  FileDeleteResponse,
  FileListResponse,
  FileRecord,
  HealthCheckResult,
  HostedAppApprovalDecisionRequest,
  HostedAppApprovalDecisionResponse,
  HostedAppApprovalsResponse,
  HostedAppListResponse,
  HostedAppRecord,
  HostedEvalListResponse,
  HostedEvalRunRecord,
  HostedEvalRunRequest,
  IngestTraceRequest,
  LifecycleWaitOptions,
  MessageCreateRequest,
  MessageCreateResponse,
  ModelRecord,
  NonGenerativeEvalRequest,
  NonGenerativeEvalResponse,
  PauseTrainingJobRequest,
  PolicyDiffResult,
  PolicyDocument,
  PolicyDomain,
  PolicyFieldChange,
  PromoteTraceRequest,
  PromoteTraceResponse,
  PublicStatusResponse,
  RequestOptions,
  RotateApiKeyRequest,
  SandboxCapabilitiesResponse,
  SandboxDeleteResponse,
  SandboxExecRequest,
  SandboxExecResponse,
  SandboxForkRequest,
  SandboxForkResponse,
  SandboxListResponse,
  SandboxNetworkListResponse,
  SandboxNetworkRecord,
  SandboxRecord,
  SandboxSnapshotRequest,
  SandboxSnapshotResponse,
  SandboxSshTokenRequest,
  SandboxSshTokenResponse,
  SandboxTunnelListResponse,
  SandboxTunnelRecord,
  SchedulerAvailabilityQuery,
  SchedulerAvailabilityResponse,
  SchedulerQuoteRequest,
  SchedulerQuoteResponse,
  ServiceAccountCredentialListResponse,
  ServiceAccountCredentialRevokeResponse,
  ServiceAccountDeleteResponse,
  ServiceAccountListResponse,
  ServiceAccountRecord,
  SubmitTrainingJobRequest,
  TemplateDryRunRequest,
  TemplateDryRunResponse,
  TemplateGetQuery,
  TemplateListResponse,
  TemplateRecord,
  TraceListQuery,
  TraceListResponse,
  TraceRecord,
  TrainingCheckpointsResponse,
  TrainingDatasetListResponse,
  TrainingDatasetRecord,
  TrainingEventsResponse,
  TrainingJobListResponse,
  TrainingJobRecord,
  TrainingPlanListResponse,
  TrainingPlanRecord,
  UpdateDeploymentRequest,
  UpdateServiceAccountRequest,
  UpgradeOpenShellRequest,
  UploadFileRequest,
  UsageAlertsResponse,
  UsageAuthorizationCheckRequest,
  UsageAuthorizationCheckResponse,
  UsageQueryParams,
  UsageQuotaResponse,
  UsageSummaryResponse,
  VolumeDeleteResponse,
  VolumeListQuery,
  VolumeListResponse,
  VolumeRecord,
  WebhookRegisterResponse,
  WebhookStatusResponse,
  WebhookTestResponse,
} from "./types.js";

export const DEFAULT_API_BASE_URL = "https://api.fwdi.ai";
export const DEFAULT_GRID_BASE_URL = "https://bff.fwdi.ai";

export interface RegionalEndpointPair {
  apiBaseUrl: string;
  gridBaseUrl: string;
}

/** Resolve canonical regional API & control-plane URLs (`ENG-11160`). */
export function resolveRegionalEndpoints(region: string, isTestEnv = false): RegionalEndpointPair | null {
  let cleaned = region.trim().toLowerCase();
  let testEnv = isTestEnv;
  if (cleaned.endsWith("-test")) {
    cleaned = cleaned.slice(0, -"-test".length);
    testEnv = true;
  }
  switch (cleaned) {
    case "eu":
    case "eu-west-1":
    case "europe-west4":
    case "euw4":
      return testEnv
        ? { apiBaseUrl: "https://eu.api.test.fwdi.ai", gridBaseUrl: "https://eu.bff.test.fwdi.ai" }
        : { apiBaseUrl: "https://eu.api.fwdi.ai", gridBaseUrl: "https://eu.bff.fwdi.ai" };
    case "us":
    case "us-west-2":
    case "us-central1":
    case "usc1":
      return testEnv
        ? { apiBaseUrl: "https://api.test.fwdi.ai", gridBaseUrl: "https://bff.test.fwdi.ai" }
        : { apiBaseUrl: "https://us.api.fwdi.ai", gridBaseUrl: "https://us.bff.fwdi.ai" };
    case "br":
    case "sa-east-1":
    case "southamerica-east1":
    case "sae1":
      return testEnv
        ? { apiBaseUrl: "https://br.api.test.fwdi.ai", gridBaseUrl: "https://br.bff.test.fwdi.ai" }
        : { apiBaseUrl: "https://br.api.fwdi.ai", gridBaseUrl: "https://br.bff.fwdi.ai" };
    case "apac":
    case "ap-northeast-1":
    case "asia-northeast1":
    case "asne1":
      return testEnv
        ? { apiBaseUrl: "https://apac.api.test.fwdi.ai", gridBaseUrl: "https://apac.bff.test.fwdi.ai" }
        : { apiBaseUrl: "https://apac.api.fwdi.ai", gridBaseUrl: "https://apac.bff.fwdi.ai" };
    default:
      return null;
  }
}

const DEFAULT_BATCH_TERMINAL_STATES = ["succeeded", "completed", "failed", "cancelled", "canceled", "expired"];
const DEFAULT_AGENT_TERMINAL_STATES = [
  "succeeded",
  "completed",
  "failed",
  "cancelled",
  "canceled",
  "expired",
  "error",
  "terminated",
  "interrupted",
  "awaiting_approval",
];

function encodeTemplatePath(templateId: string): string {
  const cleaned = templateId.trim().replace(/^\/+/, "");
  if (!cleaned) {
    throw new Error("templateId must be a non-empty string.");
  }
  return cleaned
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = canonicalizeValue((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

function diffPolicyDocuments(
  policy: PolicyDomain,
  current: PolicyDocument,
  proposed: PolicyDocument,
): PolicyDiffResult {
  const keys = Array.from(new Set([...Object.keys(current), ...Object.keys(proposed)])).sort();
  const addedFields: string[] = [];
  const removedFields: string[] = [];
  const changedFields: PolicyFieldChange[] = [];

  for (const key of keys) {
    const inCurrent = Object.prototype.hasOwnProperty.call(current, key);
    const inProposed = Object.prototype.hasOwnProperty.call(proposed, key);
    if (!inCurrent && inProposed) {
      addedFields.push(key);
    } else if (inCurrent && !inProposed) {
      removedFields.push(key);
    } else if (JSON.stringify(canonicalizeValue(current[key])) !== JSON.stringify(canonicalizeValue(proposed[key]))) {
      changedFields.push({ field: key, before: current[key], after: proposed[key] });
    }
  }

  return {
    policy,
    hasChanges: addedFields.length > 0 || removedFields.length > 0 || changedFields.length > 0,
    addedFields,
    removedFields,
    changedFields,
    current,
    proposed,
  };
}

function resolvePolicyPath(domain: PolicyDomain): string {
  if (domain === "governance") return "/v1/governance/policy";
  if (domain === "routing") return "/v1/policies/routing";
  throw new Error(`Unsupported policy domain '${String(domain)}'; expected 'governance' or 'routing'.`);
}

async function probeEndpointHealth(
  transport: ForwardHttpTransport,
  opts?: RequestOptions,
): Promise<EndpointHealthStatus> {
  const url = `${transport.baseUrl}/health`;
  const startedAt = Date.now();
  try {
    const response = await transport.requestRaw({
      method: "GET",
      path: "/health",
      ...opts,
    });
    const latencyMs = Math.max(0, Date.now() - startedAt);
    let data: Record<string, unknown> | undefined;
    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    try {
      if (contentType.includes("json")) {
        const parsed: unknown = await response.json();
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          data = parsed as Record<string, unknown>;
        }
      } else {
        const text = await response.text();
        if (text.trim()) {
          data = { body: text.trim() };
        }
      }
    } catch {
      data = undefined;
    }
    return {
      ok: true,
      url,
      statusCode: response.status,
      latencyMs,
      ...(data ? { data } : {}),
    };
  } catch (err) {
    const latencyMs = Math.max(0, Date.now() - startedAt);
    if (err instanceof ForwardApiError) {
      return {
        ok: false,
        url,
        statusCode: err.statusCode,
        latencyMs,
        error: err.message,
      };
    }
    return {
      ok: false,
      url,
      statusCode: null,
      latencyMs,
      error: redactSecrets(err instanceof Error ? err.message : String(err)),
    };
  }
}

export interface ForwardClientOptions {
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
  oidcProvider?: "github_actions" | "kubernetes";
  subjectToken?: string | (() => Promise<string>);
  subjectTokenPath?: string;
  tokenProvider?: TokenProvider;
  baseUrl?: string;
  gridBaseUrl?: string;
  authUrl?: string;
  orgId?: string;
  scopes?: string[];
  actForOrg?: string;
  actionRequestId?: string;
  /** Organization home residency region (e.g. `europe-west4`, `us-central1`) for automatic regional ingress (`ENG-11160`). */
  homeRegion?: string;
  /** Explicit regional endpoint preset (e.g. `eu`, `us`, `br`, `apac`, `eu-test`). */
  endpointRegion?: string;
  /** Explicit target execution region or `"global"` forwarded as `X-Fwdi-Target-Region` (`ENG-11160`). */
  targetRegion?: string;
  /** Explicit placement zone override (`global`, `us`, `eu`, `br`, `apac`) forwarded as `X-Fwdi-Target-Region`. */
  placementZone?: string;
  maxAttempts?: number;
  fetch?: FetchLike;
  sleep?: SleepFn;
}

export class ForwardClient {
  readonly baseUrl: string;
  readonly gridBaseUrl: string;
  readonly authUrl: string;
  readonly orgId?: string;
  readonly targetRegion?: string;

  readonly apiTransport: ForwardHttpTransport;
  readonly gridTransport: ForwardHttpTransport;
  readonly authTransport: ForwardHttpTransport;
  /** Full contract-generated operations client covering 100% of public & partner OpenAPI v1 operations. */
  readonly ops: GeneratedOperationsClient;

  private readonly fetchImpl?: FetchLike;
  private readonly sleepImpl?: SleepFn;

  constructor(opts: ForwardClientOptions = {}) {
    const env = typeof process !== "undefined" ? process.env : undefined;
    const explicitBase = opts.baseUrl ?? env?.FWDI_BASE_URL;
    const explicitGrid = opts.gridBaseUrl ?? env?.FWDI_GRID_URL;
    const explicitAuth = opts.authUrl ?? env?.FWDI_AUTH_URL;
    const presetRegion = opts.endpointRegion?.trim() || env?.FWDI_REGION?.trim() || undefined;
    const resolvedTarget =
      opts.targetRegion?.trim() ||
      opts.placementZone?.trim() ||
      env?.FWDI_TARGET_REGION?.trim() ||
      env?.FWDI_PLACEMENT_ZONE?.trim() ||
      undefined;
    this.targetRegion = resolvedTarget;

    const isTestEnv =
      Boolean(explicitBase?.includes("test.")) ||
      Boolean(explicitGrid?.includes("test.")) ||
      Boolean(explicitAuth?.includes("test.")) ||
      Boolean(presetRegion?.toLowerCase().endsWith("-test"));

    const targetPair = resolvedTarget ? resolveRegionalEndpoints(resolvedTarget, isTestEnv) : null;
    const presetPair = presetRegion ? resolveRegionalEndpoints(presetRegion, isTestEnv) : null;
    const homePair = opts.homeRegion?.trim() ? resolveRegionalEndpoints(opts.homeRegion, isTestEnv) : null;

    this.baseUrl = (
      explicitBase ??
      targetPair?.apiBaseUrl ??
      presetPair?.apiBaseUrl ??
      homePair?.apiBaseUrl ??
      DEFAULT_API_BASE_URL
    ).replace(/\/+$/, "");
    this.gridBaseUrl = (
      explicitGrid ??
      targetPair?.gridBaseUrl ??
      presetPair?.gridBaseUrl ??
      homePair?.gridBaseUrl ??
      (this.baseUrl.includes("eu.api.test.")
        ? "https://eu.bff.test.fwdi.ai"
        : this.baseUrl.includes("eu.api.")
          ? "https://eu.bff.fwdi.ai"
          : this.baseUrl.includes("test.")
            ? "https://bff.test.fwdi.ai"
            : DEFAULT_GRID_BASE_URL)
    ).replace(/\/+$/, "");
    this.authUrl = (
      explicitAuth ??
      (this.baseUrl.includes("test.") ? "https://auth.test.fwdi.ai" : DEFAULT_AUTH_URL)
    ).replace(/\/+$/, "");
    this.orgId = opts.orgId ?? env?.FWDI_ORG_ID;
    this.fetchImpl = opts.fetch;
    this.sleepImpl = opts.sleep;

    let provider = opts.tokenProvider;
    const clientId = opts.clientId ?? env?.FWDI_CLIENT_ID;
    const clientSecret = opts.clientSecret ?? env?.FWDI_CLIENT_SECRET;
    if (!provider && clientId && (clientSecret || opts.oidcProvider || opts.subjectToken || opts.subjectTokenPath)) {
      provider = new ServiceAccountTokenProvider({
        clientId,
        clientSecret,
        oidcProvider: opts.oidcProvider,
        subjectToken: opts.subjectToken,
        subjectTokenPath: opts.subjectTokenPath,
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
      targetRegion: this.targetRegion,
      maxAttempts: opts.maxAttempts,
      fetch: opts.fetch,
      sleep: opts.sleep,
    });
    this.gridTransport = new ForwardHttpTransport({
      baseUrl: this.gridBaseUrl,
      audience: this.gridBaseUrl,
      tokenProvider: provider,
      orgId: this.orgId,
      actForOrg: opts.actForOrg,
      actionRequestId: opts.actionRequestId,
      targetRegion: this.targetRegion,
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
    this.ops = new GeneratedOperationsClient({
      grid: this.gridTransport,
      api: this.apiTransport,
      auth: this.authTransport,
    });
  }

  /** Ergonomic Launchpad / Compute Pods resource (`client.pods.*`). */
  get pods() {
    const g = this.ops.compute;
    return {
      availability: (query?: Record<string, string | number | boolean | string[] | undefined>, opts?: RequestOptions) =>
        g.getComputeAvailability({ ...opts, query }),
      list: (query?: Record<string, string | number | boolean | string[] | undefined>, opts?: RequestOptions) =>
        g.listComputePods({ ...opts, query }),
      create: (body: Record<string, unknown>, opts?: RequestOptions) => g.createComputePod(body, opts),
      get: (podId: string, opts?: RequestOptions) => g.getComputePod(podId, opts),
      delete: (podId: string, opts?: RequestOptions) => g.deleteComputePod(podId, opts),
      exec: (podId: string, body: Record<string, unknown>, opts?: RequestOptions) => g.execComputePod(podId, body, opts),
      sshToken: (podId: string, body?: Record<string, unknown>, opts?: RequestOptions) =>
        g.createComputePodSshToken(podId, body, opts),
      ports: (podId: string, opts?: RequestOptions) => g.listComputePodPorts(podId, opts),
      tunnels: {
        list: (podId: string, opts?: RequestOptions) => g.listComputePodTunnels(podId, opts),
        create: (podId: string, body: Record<string, unknown>, opts?: RequestOptions) =>
          g.createComputePodTunnel(podId, body, opts),
      },
    };
  }

  /** SecOps & Managed Security operations (`client.secops.*`). */
  get secops() {
    return this.ops.secops;
  }

  /** Marketplace, Elastic Yield & Reseller operations (`client.marketplace.*`). */
  get marketplace() {
    return this.ops.marketplace;
  }

  /**
   * Ergonomic typed Elastic Yield resource (`client.elasticYield.*`) covering Mode 1A dynamic
   * policies, Mode 1B scheduled idle lending windows, reclaim, and emergency kill-switch.
   */
  get elasticYield() {
    const marketplace = this.ops.marketplace;
    return {
      getPolicy: (clusterId: string, opts?: GeneratedCallOptions): Promise<ElasticYieldClusterPolicy> =>
        marketplace.getElasticYieldPolicy(clusterId, opts) as unknown as Promise<ElasticYieldClusterPolicy>,
      updatePolicy: (
        clusterId: string,
        req: UpdateElasticYieldPolicyRequest,
        opts?: GeneratedCallOptions,
      ): Promise<ElasticYieldClusterPolicy> =>
        marketplace.updateElasticYieldPolicy(clusterId, req, opts) as unknown as Promise<ElasticYieldClusterPolicy>,
      reclaim: (clusterId: string, opts?: GeneratedCallOptions): Promise<ElasticYieldReclaimReceipt> =>
        marketplace.reclaimElasticYieldCluster(clusterId, opts) as unknown as Promise<ElasticYieldReclaimReceipt>,
      killSwitch: (clusterId: string, opts?: GeneratedCallOptions): Promise<ElasticYieldKillSwitchReceipt> =>
        marketplace.triggerElasticYieldClusterKillSwitch(
          clusterId,
          opts,
        ) as unknown as Promise<ElasticYieldKillSwitchReceipt>,
      windows: {
        list: (clusterId: string, opts?: GeneratedCallOptions): Promise<ListScheduledIdleWindowsResponse> =>
          marketplace.listElasticYieldScheduledWindows(
            clusterId,
            opts,
          ) as unknown as Promise<ListScheduledIdleWindowsResponse>,
        create: (
          clusterId: string,
          req: CreateScheduledIdleWindowRequest,
          opts?: GeneratedCallOptions,
        ): Promise<ScheduledIdleWindow> =>
          marketplace.createElasticYieldScheduledWindow(
            clusterId,
            req,
            opts,
          ) as unknown as Promise<ScheduledIdleWindow>,
        cancel: (
          clusterId: string,
          windowId: string,
          opts?: GeneratedCallOptions,
        ): Promise<ScheduledIdleWindow> =>
          marketplace.cancelElasticYieldScheduledWindow(
            clusterId,
            windowId,
            opts,
          ) as unknown as Promise<ScheduledIdleWindow>,
      },
    };
  }

  setActingFor(ownerOrgId?: string, actionRequestId?: string): void {
    this.gridTransport.setActingFor(ownerOrgId, actionRequestId);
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
      messages: {
        create: async (req: MessageCreateRequest, opts?: RequestOptions): Promise<MessageCreateResponse> => {
          const { data } = await api.requestJson<MessageCreateResponse>({
            method: "POST",
            path: "/v1/messages",
            body: { ...req, stream: false },
            ...opts,
          });
          return data;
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
      wait: async (deploymentId: string, opts?: LifecycleWaitOptions): Promise<DeploymentRecord> => {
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
      iterate: async function* (
        params?: { limit?: number },
        opts?: RequestOptions,
      ): AsyncGenerator<BatchJobRecord, void, void> {
        for await (const { items } of grid.paginateCursor<BatchJobRecord>("/v1/batch/jobs", "jobs", {
          limit: params?.limit ?? 50,
          signal: opts?.signal,
        })) {
          for (const item of items) {
            yield item;
          }
        }
      },
      get: async (jobId: string, opts?: RequestOptions): Promise<BatchJobRecord> => {
        const { data } = await grid.requestJson<BatchJobRecord>({
          method: "GET",
          path: `/v1/batch/jobs/${encodeURIComponent(jobId)}`,
          ...opts,
        });
        return data;
      },
      create: async (
        req: CreateBatchJobRequest | CreateFileBatchRequest,
        opts?: RequestOptions,
      ): Promise<BatchJobRecord> => {
        const isFileBacked = "input_file_id" in req && typeof req.input_file_id === "string" && !("inputUri" in req && req.inputUri);
        if (isFileBacked) {
          const payload = {
            input_file_id: req.input_file_id,
            endpoint: req.endpoint ?? "/v1/chat/completions",
            completion_window: req.completion_window ?? "24h",
            ...(req.metadata ? { metadata: req.metadata } : {}),
          };
          const { data } = await grid.requestJson<BatchJobRecord>({
            method: "POST",
            path: "/v1/batches",
            body: payload,
            idempotent: true,
            ...opts,
          });
          return data;
        }
        const { data } = await grid.requestJson<BatchJobRecord>({
          method: "POST",
          path: "/v1/batch/jobs",
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      listOpenAI: async (
        params?: { limit?: number; after?: string },
        opts?: RequestOptions,
      ): Promise<BatchJobListResponse> => {
        const { data } = await grid.requestJson<BatchJobListResponse>({
          method: "GET",
          path: "/v1/batches",
          query: params,
          ...opts,
        });
        return data;
      },
      cancel: async (jobId: string, opts?: RequestOptions): Promise<BatchJobRecord> => {
        try {
          const { data } = await grid.requestJson<BatchJobRecord>({
            method: "POST",
            path: `/v1/batch/jobs/${encodeURIComponent(jobId)}/cancel`,
            ...opts,
          });
          return data;
        } catch (err) {
          if (err instanceof ForwardApiError && err.statusCode === 404) {
            const { data } = await grid.requestJson<BatchJobRecord>({
              method: "POST",
              path: `/v1/batches/${encodeURIComponent(jobId)}/cancel`,
              ...opts,
            });
            return data;
          }
          throw err;
        }
      },
      wait: async (jobId: string, opts?: LifecycleWaitOptions): Promise<BatchJobRecord> => {
        const { resource } = await grid.waitForLifecycle<BatchJobRecord>(
          `/v1/batch/jobs/${encodeURIComponent(jobId)}`,
          {
            terminalStates: opts?.terminalStates ?? DEFAULT_BATCH_TERMINAL_STATES,
            maxPolls: opts?.maxPolls,
            signal: opts?.signal,
          },
        );
        return resource;
      },
    };
  }

  get agents() {
    const api = this.apiTransport;
    const grid = this.gridTransport;

    const agentRequest = async <T>(
      method: "GET" | "POST",
      apiPath: string,
      gridPath: string,
      body?: unknown,
      opts?: RequestOptions & { idempotent?: boolean },
    ): Promise<T> => {
      try {
        const { data } = await api.requestJson<T>({
          method,
          path: apiPath,
          ...(body !== undefined ? { body } : {}),
          ...opts,
        });
        return data;
      } catch (err) {
        if (err instanceof ForwardApiError && err.statusCode === 404) {
          const { data } = await grid.requestJson<T>({
            method,
            path: gridPath,
            ...(body !== undefined ? { body } : {}),
            ...opts,
          });
          return data;
        }
        throw err;
      }
    };

    return {
      catalog: async (opts?: RequestOptions): Promise<AgentCatalogResponse> => {
        const { data } = await grid.requestJson<AgentCatalogResponse>({
          method: "GET",
          path: "/v1/agents/catalog",
          ...opts,
        });
        return data;
      },
      estimate: async (req: AgentEstimateRequest, opts?: RequestOptions): Promise<AgentEstimateResponse> => {
        const payload = {
          goal: req.goal,
          tools: req.tools ?? [],
          tier_policy: (req.tier_policy ?? "flash_first").replace(/-/g, "_"),
          history_length: req.history_length ?? 0,
        };
        return agentRequest<AgentEstimateResponse>("POST", "/v1/agent/estimate", "/v1/agents/estimate", payload, opts);
      },
      delegate: async (req: AgentDelegateRequest, opts?: RequestOptions): Promise<AgentRunRecord> =>
        agentRequest<AgentRunRecord>("POST", "/v1/agent/delegate", "/v1/agents/delegate", req, {
          idempotent: true,
          ...opts,
        }),
      listRuns: async (params?: { limit?: number }, opts?: RequestOptions): Promise<AgentRunListResponse> => {
        const { data } = await grid.requestJson<AgentRunListResponse>({
          method: "GET",
          path: "/v1/agents/runs",
          query: params ? { limit: params.limit } : undefined,
          ...opts,
        });
        return data;
      },
      getRun: async (runId: string, opts?: RequestOptions): Promise<AgentRunRecord> => {
        const enc = encodeURIComponent(runId);
        return agentRequest<AgentRunRecord>("GET", `/v1/agent/runs/${enc}`, `/v1/agents/runs/${enc}`, undefined, opts);
      },
      getRunByIdempotencyKey: async (idempotencyKey: string, opts?: RequestOptions): Promise<AgentRunRecord> => {
        const enc = encodeURIComponent(idempotencyKey);
        return agentRequest<AgentRunRecord>(
          "GET",
          `/v1/agent/runs/by-idempotency/${enc}`,
          `/v1/agents/runs/by-idempotency/${enc}`,
          undefined,
          opts,
        );
      },
      getReceipt: async (runId: string, opts?: RequestOptions): Promise<AgentReceiptRecord> => {
        const enc = encodeURIComponent(runId);
        return agentRequest<AgentReceiptRecord>(
          "GET",
          `/v1/agent/runs/${enc}/receipt`,
          `/v1/agents/runs/${enc}/receipt`,
          undefined,
          opts,
        );
      },
      resume: async (runId: string, req: AgentResumeRequest, opts?: RequestOptions): Promise<AgentRunRecord> => {
        const body: Record<string, unknown> = { decision: req.decision };
        if (req.note !== undefined) {
          body.note = req.note;
        }
        const enc = encodeURIComponent(runId);
        return agentRequest<AgentRunRecord>(
          "POST",
          `/v1/agent/runs/${enc}/resume`,
          `/v1/agents/runs/${enc}/resume`,
          body,
          opts,
        );
      },
      cancel: async (runId: string, opts?: RequestOptions): Promise<AgentRunRecord> => {
        const enc = encodeURIComponent(runId);
        return agentRequest<AgentRunRecord>(
          "POST",
          `/v1/agent/runs/${enc}/cancel`,
          `/v1/agents/runs/${enc}/cancel`,
          undefined,
          opts,
        );
      },
      wait: async (runId: string, opts?: LifecycleWaitOptions): Promise<AgentRunRecord> => {
        const enc = encodeURIComponent(runId);
        const waitOpts = {
          terminalStates: opts?.terminalStates ?? DEFAULT_AGENT_TERMINAL_STATES,
          maxPolls: opts?.maxPolls,
          signal: opts?.signal,
        };
        try {
          const { resource } = await api.waitForLifecycle<AgentRunRecord>(`/v1/agent/runs/${enc}`, waitOpts);
          return resource;
        } catch (err) {
          if (err instanceof ForwardApiError && err.statusCode === 404) {
            const { resource } = await grid.waitForLifecycle<AgentRunRecord>(`/v1/agents/runs/${enc}`, waitOpts);
            return resource;
          }
          throw err;
        }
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
      list: async (orgId?: string, opts?: RequestOptions): Promise<ServiceAccountListResponse> => {
        const { data } = await auth.requestJson<ServiceAccountListResponse>({
          method: "GET",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts`,
          ...opts,
        });
        return data;
      },
      get: async (
        serviceAccountId: string,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<ServiceAccountRecord> => {
        const { data } = await auth.requestJson<ServiceAccountRecord>({
          method: "GET",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}`,
          ...opts,
        });
        return data;
      },
      create: async (
        req: CreateServiceAccountRequest,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<CreateServiceAccountResponse> => {
        const { data } = await auth.requestJson<CreateServiceAccountResponse>({
          method: "POST",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts`,
          body: req,
          ...opts,
        });
        return data;
      },
      update: async (
        serviceAccountId: string,
        req: UpdateServiceAccountRequest,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<ServiceAccountRecord> => {
        const { data } = await auth.requestJson<ServiceAccountRecord>({
          method: "PATCH",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}`,
          body: req,
          ...opts,
        });
        return data;
      },
      disable: async (
        serviceAccountId: string,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<ServiceAccountRecord> => {
        const { data } = await auth.requestJson<ServiceAccountRecord>({
          method: "POST",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}/disable`,
          ...opts,
        });
        return data;
      },
      enable: async (
        serviceAccountId: string,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<ServiceAccountRecord> => {
        const { data } = await auth.requestJson<ServiceAccountRecord>({
          method: "POST",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}/enable`,
          ...opts,
        });
        return data;
      },
      delete: async (
        serviceAccountId: string,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<ServiceAccountDeleteResponse> => {
        const { data } = await auth.requestJson<ServiceAccountDeleteResponse>({
          method: "DELETE",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}`,
          ...opts,
        });
        return data;
      },
      listCredentials: async (
        serviceAccountId: string,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<ServiceAccountCredentialListResponse> => {
        const { data } = await auth.requestJson<ServiceAccountRecord>({
          method: "GET",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}`,
          ...opts,
        });
        const credentials = Array.isArray(data.credentials) ? data.credentials : [];
        return { credentials, total: credentials.length };
      },
      createCredential: async (
        serviceAccountId: string,
        req?: CreateServiceAccountCredentialRequest,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<CreateServiceAccountCredentialResponse> => {
        const body: Record<string, unknown> = {
          name: req?.name ?? "primary",
          expires_in_days: req?.expires_in_days ?? 90,
        };
        if (req?.revoke_credential_id) {
          body.revoke_credential_id = req.revoke_credential_id;
        }
        const { data } = await auth.requestJson<CreateServiceAccountCredentialResponse>({
          method: "POST",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}/credentials`,
          body,
          ...opts,
        });
        return data;
      },
      revokeCredential: async (
        serviceAccountId: string,
        credentialId: string,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<ServiceAccountCredentialRevokeResponse> => {
        const { data } = await auth.requestJson<ServiceAccountCredentialRevokeResponse>({
          method: "DELETE",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}/credentials/${encodeURIComponent(credentialId)}`,
          ...opts,
        });
        return data;
      },
      listFederationRules: async (
        serviceAccountId: string,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<FederationRuleListResponse> => {
        const { data } = await auth.requestJson<FederationRuleListResponse>({
          method: "GET",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}/federation-rules`,
          ...opts,
        });
        return data;
      },
      addFederationRule: async (
        serviceAccountId: string,
        req: AddFederationRuleRequest,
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
      deleteFederationRule: async (
        serviceAccountId: string,
        ruleId: string,
        orgId?: string,
        opts?: RequestOptions,
      ): Promise<FederationRuleDeleteResponse> => {
        const { data } = await auth.requestJson<FederationRuleDeleteResponse>({
          method: "DELETE",
          path: `/v1/organizations/${resolveOrg(orgId)}/service-accounts/${encodeURIComponent(serviceAccountId)}/federation-rules/${encodeURIComponent(ruleId)}`,
          ...opts,
        });
        return data;
      },
    };
  }

  get files() {
    const grid = this.gridTransport;
    return {
      list: async (params?: { purpose?: string; limit?: number }, opts?: RequestOptions): Promise<FileListResponse> => {
        const { data } = await grid.requestJson<FileListResponse>({
          method: "GET",
          path: "/v1/files",
          query: params ? { purpose: params.purpose, limit: params.limit } : undefined,
          ...opts,
        });
        return data;
      },
      get: async (fileId: string, opts?: RequestOptions): Promise<FileRecord> => {
        const { data } = await grid.requestJson<FileRecord>({
          method: "GET",
          path: `/v1/files/${encodeURIComponent(fileId)}`,
          ...opts,
        });
        return data;
      },
      upload: async (req: UploadFileRequest, opts?: RequestOptions): Promise<FileRecord> => {
        const purpose = req.purpose ?? "batch";
        const contentType = req.contentType ?? "application/jsonl";
        if (req.mode === "json") {
          const payload: Record<string, unknown> = {
            filename: req.filename,
            purpose,
            content_type: contentType,
          };
          if (typeof req.content === "string") {
            payload.content = req.content;
          } else if (req.content instanceof Blob) {
            const bytes = new Uint8Array(await req.content.arrayBuffer());
            payload.content_base64 = bytesToBase64(bytes);
          } else if (req.content instanceof ArrayBuffer) {
            payload.content_base64 = bytesToBase64(new Uint8Array(req.content));
          } else {
            payload.content_base64 = bytesToBase64(req.content);
          }
          const { data } = await grid.requestJson<FileRecord>({
            method: "POST",
            path: "/v1/files",
            body: payload,
            ...opts,
          });
          return data;
        }

        const form = new FormData();
        form.append("purpose", purpose);
        let blob: Blob;
        if (req.content instanceof Blob) {
          blob = req.content;
        } else if (typeof req.content === "string") {
          blob = new Blob([req.content], { type: contentType });
        } else if (req.content instanceof ArrayBuffer) {
          blob = new Blob([req.content], { type: contentType });
        } else {
          blob = new Blob([new Uint8Array(req.content)], { type: contentType });
        }
        form.append("file", blob, req.filename);

        const { data } = await grid.requestJson<FileRecord>({
          method: "POST",
          path: "/v1/files",
          rawBody: form,
          ...opts,
        });
        return data;
      },
      download: async (fileId: string, opts?: RequestOptions): Promise<Uint8Array> => {
        const { data } = await grid.requestBytes({
          method: "GET",
          path: `/v1/files/${encodeURIComponent(fileId)}/content`,
          ...opts,
        });
        return data;
      },
      delete: async (fileId: string, opts?: RequestOptions): Promise<FileDeleteResponse> => {
        const { data } = await grid.requestJson<FileDeleteResponse>({
          method: "DELETE",
          path: `/v1/files/${encodeURIComponent(fileId)}`,
          ...opts,
        });
        return data;
      },
    };
  }

  get usage() {
    const grid = this.gridTransport;
    return {
      summary: async (params?: UsageQueryParams, opts?: RequestOptions): Promise<UsageSummaryResponse> => {
        const { data } = await grid.requestJson<UsageSummaryResponse>({
          method: "GET",
          path: "/v1/usage",
          query: params ? { from: params.from, to: params.to } : undefined,
          ...opts,
        });
        return data;
      },
      alerts: async (opts?: RequestOptions): Promise<UsageAlertsResponse> => {
        const { data } = await grid.requestJson<UsageAlertsResponse>({
          method: "GET",
          path: "/v1/usage/alerts",
          ...opts,
        });
        return data;
      },
      quota: async (opts?: RequestOptions): Promise<UsageQuotaResponse> => {
        const { data } = await grid.requestJson<UsageQuotaResponse>({
          method: "GET",
          path: "/v1/usage/quota",
          ...opts,
        });
        return data;
      },
      check: async (
        req?: UsageAuthorizationCheckRequest,
        opts?: RequestOptions,
      ): Promise<UsageAuthorizationCheckResponse> => {
        const body: Record<string, unknown> = {
          estimatedAcu: req?.estimatedAcu ?? 1.0,
        };
        if (req?.estimatedUsd !== undefined) {
          body.estimatedUsd = req.estimatedUsd;
        }
        if (req?.estimatedCredits !== undefined) {
          body.estimatedCredits = req.estimatedCredits;
        }
        const { data } = await grid.requestJson<UsageAuthorizationCheckResponse>({
          method: "POST",
          path: "/v1/usage/authorization-check",
          body,
          ...opts,
        });
        return data;
      },
      exportCsv: async (params?: UsageQueryParams, opts?: RequestOptions): Promise<string> => {
        const { data } = await grid.requestText({
          method: "GET",
          path: "/v1/usage/export",
          query: {
            format: "csv",
            from: params?.from,
            to: params?.to,
          },
          ...opts,
          headers: { Accept: "text/csv", ...(opts?.headers ?? {}) },
        });
        return data;
      },
    };
  }

  get keys() {
    const grid = this.gridTransport;
    const baseUrl = this.baseUrl;
    const orgId = this.orgId;
    const fetchImpl = this.fetchImpl;
    const sleepImpl = this.sleepImpl;

    const createKey = async (req: CreateApiKeyRequest, opts?: RequestOptions): Promise<ApiKeyCreateResponse> => {
      const body: Record<string, unknown> = { name: req.name };
      if (req.purpose !== undefined) {
        body.purpose = req.purpose;
      }
      const { data } = await grid.requestJson<ApiKeyCreateResponse>({
        method: "POST",
        path: "/v1/keys",
        body,
        idempotent: true,
        ...opts,
      });
      return data;
    };

    const revokeKey = async (keyId: string, opts?: RequestOptions): Promise<ApiKeyRevokeResponse> => {
      const { data } = await grid.requestJson<ApiKeyRevokeResponse>({
        method: "DELETE",
        path: `/v1/keys/${encodeURIComponent(keyId)}`,
        ...opts,
      });
      return data;
    };

    return {
      list: async (params?: { limit?: number; after?: string }, opts?: RequestOptions): Promise<ApiKeyListResponse> => {
        const { data } = await grid.requestJson<ApiKeyListResponse>({
          method: "GET",
          path: "/v1/keys",
          query: params,
          ...opts,
        });
        return data;
      },
      create: createKey,
      rotate: async (
        oldKeyId: string,
        req: RotateApiKeyRequest,
        opts?: RequestOptions,
      ): Promise<ApiKeyRotateResponse> => {
        const created = await createKey({ name: req.name, purpose: req.purpose }, opts);
        const nestedKey =
          created.key && typeof created.key === "object" ? (created.key as Record<string, unknown>) : undefined;
        const newKeyId = String(created.id ?? created.keyId ?? nestedKey?.id ?? nestedKey?.keyId ?? "").trim();
        const rawKeyStr = typeof created.key === "string" ? created.key : "";
        const newSecret = String(
          created.secret ?? created.apiKey ?? rawKeyStr ?? nestedKey?.secret ?? created.token ?? "",
        ).trim();

        if (!newKeyId) {
          throw new Error("KEY_ROTATION_INCOMPLETE: create key response omitted key ID; old key was not revoked.");
        }
        if (!newSecret) {
          throw new Error(
            `KEY_ROTATION_SECRET_MISSING: created key '${newKeyId}' returned no one-time secret; old key was not revoked.`,
          );
        }

        let verification: Record<string, unknown> | undefined;
        if (!req.skipVerify) {
          const probeTransport = new ForwardHttpTransport({
            baseUrl,
            audience: baseUrl,
            tokenProvider: new StaticBearerTokenProvider(newSecret),
            orgId,
            maxAttempts: 1,
            fetch: fetchImpl,
            sleep: sleepImpl,
          });
          try {
            const { data } = await probeTransport.requestJson<Record<string, unknown>>({
              method: "GET",
              path: "/v1/models",
              signal: opts?.signal,
            });
            verification = data;
          } catch (err) {
            return {
              status: "verification_failed_old_key_retained",
              oldKeyId,
              oldKeyRevoked: false,
              newKeyId,
              newKeyMasked: maskSecret(newSecret),
              verificationError: redactSecrets(err instanceof Error ? err.message : String(err)),
            };
          }
        }

        const revokeReceipt = await revokeKey(oldKeyId, {
          signal: opts?.signal,
          headers: opts?.headers,
        });
        return {
          status: "rotated",
          oldKeyId,
          oldKeyRevoked: true,
          newKeyId,
          newKeyMasked: maskSecret(newSecret),
          secret: newSecret,
          key: created,
          revokeReceipt,
          ...(verification ? { verification } : {}),
        };
      },
      revoke: revokeKey,
    };
  }

  get clusters() {
    const grid = this.gridTransport;
    return {
      list: async (opts?: RequestOptions): Promise<ClusterListResponse> => {
        const { data } = await grid.requestJson<ClusterListResponse>({
          method: "GET",
          path: "/v1/clusters",
          ...opts,
        });
        return data;
      },
      get: async (clusterId: string, opts?: RequestOptions): Promise<ClusterRecord> => {
        const { data } = await grid.requestJson<ClusterRecord>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}`,
          ...opts,
        });
        return data;
      },
      kubeconfig: async (
        clusterId: string,
        params?: ClusterKubeconfigQuery,
        opts?: RequestOptions,
      ): Promise<ClusterKubeconfigResponse> => {
        const rawMode = params?.authMode;
        const authMode = rawMode === "bearer" ? "token" : rawMode;
        const { data } = await grid.requestJson<ClusterKubeconfigResponse>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/kubeconfig`,
          query: authMode ? { authMode } : undefined,
          ...opts,
        });
        return data;
      },
      addons: async (clusterId: string, opts?: RequestOptions): Promise<ClusterAddonsResponse> => {
        const { data } = await grid.requestJson<ClusterAddonsResponse>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/addons`,
          ...opts,
        });
        return data;
      },
      health: async (clusterId: string, opts?: RequestOptions): Promise<ClusterHealthResponse> => {
        const encoded = encodeURIComponent(clusterId);
        const [obsResp, provResp] = await Promise.all([
          grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encoded}/observability`,
            ...opts,
          }),
          grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encoded}/provisioning-status`,
            ...opts,
          }),
        ]);
        return {
          clusterId,
          observability: obsResp.data,
          provisioningStatus: provResp.data,
        };
      },
      events: async (clusterId: string, opts?: RequestOptions): Promise<ClusterEventsResponse> => {
        const { data } = await grid.requestJson<ClusterEventsResponse>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/logs`,
          ...opts,
        });
        return data;
      },
      sla: async (
        clusterId: string,
        params?: ClusterSlaQuery,
        opts?: RequestOptions,
      ): Promise<ClusterSlaResponse> => {
        const encoded = encodeURIComponent(clusterId);
        const query = params?.environment ? { environment: params.environment } : undefined;
        const [snapResp, reconResp] = await Promise.all([
          grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encoded}/contract-delivery/snapshot`,
            query,
            ...opts,
          }),
          grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encoded}/contract-delivery/reconciliation`,
            query,
            ...opts,
          }),
        ]);
        return {
          clusterId,
          snapshot: snapResp.data,
          reconciliation: reconResp.data,
        };
      },
      auditLogs: async (
        clusterId: string,
        params?: ClusterAuditLogsQuery,
        opts?: RequestOptions,
      ): Promise<ClusterAuditLogsResponse> => {
        const { data } = await grid.requestJson<ClusterAuditLogsResponse>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/audit-logs/events`,
          query: {
            format: "json",
            limit: params?.limit ?? 50,
            verb: params?.verb,
            namespace: params?.namespace,
            resource: params?.resource,
            user: params?.user,
            minStatusCode: params?.minStatusCode,
            since: params?.since,
            until: params?.until,
          },
          ...opts,
        });
        return data;
      },
      maintenance: async (
        clusterId: string,
        params?: ClusterMaintenanceQuery,
        opts?: RequestOptions,
      ): Promise<ClusterMaintenanceResponse> => {
        const { data } = await grid.requestJson<ClusterMaintenanceResponse>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/upgrade-paths`,
          query: {
            allowMultiHop: params?.allowMultiHop ?? true,
            targetKubernetesTrack: params?.targetKubernetesTrack,
            targetKubernetesVersion: params?.targetKubernetesVersion,
            targetVClusterVersion: params?.targetVClusterVersion,
            disruptionMode: params?.disruptionMode,
          },
          ...opts,
        });
        return data;
      },
      hardwareFaults: async (
        clusterId: string,
        params?: ClusterHardwareFaultsQuery,
        opts?: RequestOptions,
      ): Promise<ClusterHardwareFaultsResponse> => {
        const { data } = await grid.requestJson<ClusterHardwareFaultsResponse>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/hardware-faults`,
          query: {
            status: params?.status,
            limit: params?.limit ?? 50,
          },
          ...opts,
        });
        return data;
      },
      shared: async (
        params?: { assignedToMe?: boolean },
        opts?: RequestOptions,
      ): Promise<SharedClustersResponse> => {
        const { data } = await grid.requestJson<SharedClustersResponse>({
          method: "GET",
          path: "/v1/clusters/shared",
          query: params?.assignedToMe ? { assignedToMe: "true" } : undefined,
          ...opts,
        });
        return data;
      },
      connectionInfo: async (
        clusterId: string,
        params?: { ownerOrgId?: string },
        opts?: RequestOptions,
      ): Promise<ClusterConnectionInfo> => {
        const owner = params?.ownerOrgId?.trim();
        const { data } = await grid.requestJson<ClusterConnectionInfo>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/connection-info`,
          query: owner ? { ownerOrgId: owner } : undefined,
          ...opts,
        });
        return data;
      },
      actionAuthority: async (opts?: RequestOptions): Promise<ClusterActionAuthorityResponse> => {
        const { data } = await grid.requestJson<ClusterActionAuthorityResponse>({
          method: "GET",
          path: "/v1/clusters/action-authority",
          ...opts,
        });
        return data;
      },
      listApprovals: async (
        clusterId: string,
        params?: { includeInactive?: boolean },
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/access/approvals`,
          query: params?.includeInactive ? { includeInactive: "true" } : undefined,
          ...opts,
        });
        return data;
      },
      grantApproval: async (
        clusterId: string,
        req: GrantClusterCompanyApprovalBody,
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "POST",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/access/approvals`,
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      revokeApproval: async (
        clusterId: string,
        approvalId: string,
        reason?: string,
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "DELETE",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/access/approvals/${encodeURIComponent(approvalId)}`,
          body: reason ? { reason } : undefined,
          ...opts,
        });
        return data;
      },
      assignApprovalMember: async (
        clusterId: string,
        approvalId: string,
        req: AssignClusterApprovalMemberBody,
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "POST",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/access/approvals/${encodeURIComponent(approvalId)}/members`,
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      removeApprovalMember: async (
        clusterId: string,
        approvalId: string,
        memberUserId: string,
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "DELETE",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/access/approvals/${encodeURIComponent(approvalId)}/members/${encodeURIComponent(memberUserId)}`,
          ...opts,
        });
        return data;
      },
      listActionRequests: async (
        clusterId: string,
        params?: { status?: ClusterActionRequestStatus },
        opts?: RequestOptions,
      ): Promise<{ actionRequests: ClusterActionRequest[]; count: number }> => {
        const { data } = await grid.requestJson<{ actionRequests: ClusterActionRequest[]; count: number }>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/action-requests`,
          query: params?.status ? { status: params.status } : undefined,
          ...opts,
        });
        return data;
      },
      getActionRequest: async (
        clusterId: string,
        requestId: string,
        opts?: RequestOptions,
      ): Promise<{ actionRequest: ClusterActionRequest }> => {
        const { data } = await grid.requestJson<{ actionRequest: ClusterActionRequest }>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/action-requests/${encodeURIComponent(requestId)}`,
          ...opts,
        });
        return data;
      },
      createActionRequest: async (
        clusterId: string,
        req: CreateClusterActionRequestBody,
        opts?: RequestOptions,
      ): Promise<{ actionRequest: ClusterActionRequest }> => {
        const { data } = await grid.requestJson<{ actionRequest: ClusterActionRequest }>({
          method: "POST",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/action-requests`,
          body: req,
          actForOrg: opts?.actForOrg ?? req.ownerOrgId,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      decideActionRequest: async (
        clusterId: string,
        requestId: string,
        req: DecideClusterActionRequestBody,
        opts?: RequestOptions,
      ): Promise<{ actionRequest: ClusterActionRequest }> => {
        const { data } = await grid.requestJson<{ actionRequest: ClusterActionRequest }>({
          method: "POST",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/action-requests/${encodeURIComponent(requestId)}/decide`,
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      listMaintenanceWindows: async (
        clusterId: string,
        params?: { includeInactive?: boolean },
        opts?: RequestOptions,
      ): Promise<{ maintenanceWindows: ClusterMaintenanceWindow[]; count: number }> => {
        const { data } = await grid.requestJson<{ maintenanceWindows: ClusterMaintenanceWindow[]; count: number }>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/maintenance-windows`,
          query: params?.includeInactive ? { includeInactive: "true" } : undefined,
          ...opts,
        });
        return data;
      },
      createMaintenanceWindow: async (
        clusterId: string,
        req: CreateClusterMaintenanceWindowBody,
        opts?: RequestOptions,
      ): Promise<{ maintenanceWindow: ClusterMaintenanceWindow }> => {
        const { data } = await grid.requestJson<{ maintenanceWindow: ClusterMaintenanceWindow }>({
          method: "POST",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/maintenance-windows`,
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      revokeMaintenanceWindow: async (
        clusterId: string,
        windowId: string,
        opts?: RequestOptions,
      ): Promise<{ maintenanceWindow: ClusterMaintenanceWindow }> => {
        const { data } = await grid.requestJson<{ maintenanceWindow: ClusterMaintenanceWindow }>({
          method: "DELETE",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/maintenance-windows/${encodeURIComponent(windowId)}`,
          ...opts,
        });
        return data;
      },
      attestation: async (clusterId: string, opts?: RequestOptions): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "GET",
          path: `/v1/clusters/${encodeURIComponent(clusterId)}/attestation`,
          ...opts,
        });
        return data;
      },
      validation: {
        list: async (clusterId: string, opts?: RequestOptions): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs`,
            ...opts,
          });
          return data;
        },
        create: async (
          clusterId: string,
          req: {
            customer_reference: string;
            contract_reference?: string;
            supersedes_run_id?: string;
            profile?: "standard" | "deep";
            baseline_id?: string;
          },
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "POST",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs`,
            body: req,
            idempotent: true,
            ...opts,
          });
          return data;
        },
        get: async (clusterId: string, runId: string, opts?: RequestOptions): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs/${encodeURIComponent(runId)}`,
            ...opts,
          });
          return data;
        },
        export: async (
          clusterId: string,
          runId: string,
          format: "json" | "csv" | "html" | "pdf" | "zip" = "json",
          opts?: RequestOptions,
        ): Promise<Uint8Array> => {
          const { data } = await grid.requestBytes({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs/${encodeURIComponent(runId)}/export`,
            query: { format },
            ...opts,
          });
          return data;
        },
        downloadArtifact: async (
          clusterId: string,
          runId: string,
          artifactId: string,
          opts?: RequestOptions,
        ): Promise<Uint8Array> => {
          const { data } = await grid.requestBytes({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs/${encodeURIComponent(runId)}/artifacts/${encodeURIComponent(artifactId)}`,
            ...opts,
          });
          return data;
        },
        handoff: async (
          clusterId: string,
          runId: string,
          req: { action: "release" | "deliver" | "acknowledge"; package_sha256: string },
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "POST",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs/${encodeURIComponent(runId)}/handoff`,
            body: req,
            ...opts,
          });
          return data;
        },
        cancel: async (clusterId: string, runId: string, opts?: RequestOptions): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "POST",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs/${encodeURIComponent(runId)}/cancel`,
            ...opts,
          });
          return data;
        },
        getAttestation: async (
          clusterId: string,
          runId: string,
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs/${encodeURIComponent(runId)}/attestation`,
            ...opts,
          });
          return data;
        },
        verifyAttestation: async (
          clusterId: string,
          runId: string,
          envelope: Record<string, unknown>,
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "POST",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/validation-runs/${encodeURIComponent(runId)}/attestation/verify`,
            body: envelope,
            ...opts,
          });
          return data;
        },
      },
      healthChecks: {
        catalog: async (clusterId: string, opts?: RequestOptions): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/health-checks/catalog`,
            ...opts,
          });
          return data;
        },
        list: async (
          clusterId: string,
          params?: { limit?: number; after?: string },
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const query: Record<string, string> = {};
          if (params?.limit !== undefined) query.limit = String(params.limit);
          if (params?.after) query.after = params.after;
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/health-checks`,
            query: Object.keys(query).length ? query : undefined,
            ...opts,
          });
          return data;
        },
        create: async (
          clusterId: string,
          req: {
            checkType: string;
            profile?: "standard" | "deep";
            nodeAliases?: string[];
            params?: Record<string, unknown>;
            force?: boolean;
          },
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "POST",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/health-checks`,
            body: req,
            idempotent: true,
            ...opts,
          });
          return data;
        },
        get: async (
          clusterId: string,
          checkRunId: string,
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/health-checks/${encodeURIComponent(checkRunId)}`,
            ...opts,
          });
          return data;
        },
        nodeOutput: async (
          clusterId: string,
          checkRunId: string,
          nodeAlias: string,
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/health-checks/${encodeURIComponent(checkRunId)}/nodes/${encodeURIComponent(nodeAlias)}/output`,
            ...opts,
          });
          return data;
        },
        cancel: async (
          clusterId: string,
          checkRunId: string,
          opts?: RequestOptions,
        ): Promise<Record<string, unknown>> => {
          const { data } = await grid.requestJson<Record<string, unknown>>({
            method: "POST",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/health-checks/${encodeURIComponent(checkRunId)}/cancel`,
            ...opts,
          });
          return data;
        },
        export: async (
          clusterId: string,
          checkRunId: string,
          format: "json" | "csv" | "html" | "pdf" = "json",
          opts?: RequestOptions,
        ): Promise<Uint8Array> => {
          const { data } = await grid.requestBytes({
            method: "GET",
            path: `/v1/clusters/${encodeURIComponent(clusterId)}/health-checks/${encodeURIComponent(checkRunId)}/export`,
            query: { format },
            ...opts,
          });
          return data;
        },
      },
    };
  }

  get benchmarks() {
    const grid = this.gridTransport;
    return {
      listBaselines: async (opts?: RequestOptions): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "GET",
          path: "/v1/benchmarks/baselines",
          ...opts,
        });
        return data;
      },
      verify: async (
        req: Record<string, unknown>,
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "POST",
          path: "/v1/benchmarks/verify",
          body: req,
          ...opts,
        });
        return data;
      },
      createRun: async (
        req: Record<string, unknown>,
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "POST",
          path: "/v1/benchmarks/runs",
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      listRuns: async (
        params?: { clusterId?: string; limit?: number; after?: string },
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const query: Record<string, string> = {};
        if (params?.clusterId) query.cluster_id = params.clusterId;
        if (params?.limit !== undefined) query.limit = String(params.limit);
        if (params?.after) query.after = params.after;
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "GET",
          path: "/v1/benchmarks/runs",
          query: Object.keys(query).length ? query : undefined,
          ...opts,
        });
        return data;
      },
      getRun: async (runId: string, opts?: RequestOptions): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "GET",
          path: `/v1/benchmarks/runs/${encodeURIComponent(runId)}`,
          ...opts,
        });
        return data;
      },
      getAttestation: async (runId: string, opts?: RequestOptions): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "GET",
          path: `/v1/benchmarks/runs/${encodeURIComponent(runId)}/attestation`,
          ...opts,
        });
        return data;
      },
      verifyAttestation: async (
        runId: string,
        envelope: Record<string, unknown>,
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "POST",
          path: `/v1/benchmarks/runs/${encodeURIComponent(runId)}/attestation/verify`,
          body: envelope,
          ...opts,
        });
        return data;
      },
    };
  }

  get reservations() {
    const grid = this.gridTransport;
    return {
      list: async (
        params?: {
          status?: string;
          region?: string;
          acceleratorType?: string;
          limit?: number;
          after?: string;
        },
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const query: Record<string, string> = {};
        if (params?.status) query.status = params.status;
        if (params?.region) query.region = params.region;
        if (params?.acceleratorType) query.accelerator_type = params.acceleratorType;
        if (params?.limit !== undefined) query.limit = String(params.limit);
        if (params?.after) query.after = params.after;
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "GET",
          path: "/v1/reservations",
          query: Object.keys(query).length ? query : undefined,
          ...opts,
        });
        return data;
      },
      get: async (reservationId: string, opts?: RequestOptions): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "GET",
          path: `/v1/reservations/${encodeURIComponent(reservationId)}`,
          ...opts,
        });
        return data;
      },
      check: async (
        reservationId: string,
        req: { gpuCount: number; acceleratorType?: string; region?: string },
        opts?: RequestOptions,
      ): Promise<Record<string, unknown>> => {
        const { data } = await grid.requestJson<Record<string, unknown>>({
          method: "POST",
          path: `/v1/reservations/${encodeURIComponent(reservationId)}/check`,
          body: req,
          ...opts,
        });
        return data;
      },
    };
  }

  get sandboxes() {
    const grid = this.gridTransport;
    return {
      list: async (opts?: RequestOptions): Promise<SandboxListResponse> => {
        const { data } = await grid.requestJson<SandboxListResponse>({
          method: "GET",
          path: "/v1/sandboxes",
          ...opts,
        });
        return data;
      },
      create: async (req: CreateSandboxRequest, opts?: RequestOptions): Promise<SandboxRecord> => {
        const { data } = await grid.requestJson<SandboxRecord>({
          method: "POST",
          path: "/v1/sandboxes",
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      get: async (sandboxId: string, opts?: RequestOptions): Promise<SandboxRecord> => {
        const { data } = await grid.requestJson<SandboxRecord>({
          method: "GET",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}`,
          ...opts,
        });
        return data;
      },
      exec: async (
        sandboxId: string,
        req: SandboxExecRequest,
        opts?: RequestOptions,
      ): Promise<SandboxExecResponse> => {
        const { data } = await grid.requestJson<SandboxExecResponse>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/exec`,
          body: {
            command: req.command,
            workdir: req.workdir ?? "/workspace",
          },
          ...opts,
        });
        return data;
      },
      snapshot: async (
        sandboxId: string,
        req?: SandboxSnapshotRequest,
        opts?: RequestOptions,
      ): Promise<SandboxSnapshotResponse> => {
        const { data } = await grid.requestJson<SandboxSnapshotResponse>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/snapshot`,
          body: req?.name ? { name: req.name } : undefined,
          ...opts,
        });
        return data;
      },
      fork: async (
        sandboxId: string,
        req?: SandboxForkRequest,
        opts?: RequestOptions,
      ): Promise<SandboxForkResponse> => {
        const body: Record<string, unknown> = {
          count: req?.count ?? 1,
          withMemory: req?.withMemory ?? true,
        };
        const resolvedName = req?.name ?? req?.prefix;
        if (resolvedName) {
          body.name = resolvedName;
        }
        if (req?.prefix) {
          body.prefix = req.prefix;
        }
        const { data } = await grid.requestJson<SandboxForkResponse>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/fork`,
          body,
          ...opts,
        });
        return data;
      },
      delete: async (sandboxId: string, opts?: RequestOptions): Promise<SandboxDeleteResponse> => {
        const { data } = await grid.requestJson<SandboxDeleteResponse>({
          method: "DELETE",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}`,
          ...opts,
        });
        return data;
      },
      pause: async (sandboxId: string, opts?: RequestOptions): Promise<SandboxRecord> => {
        const { data } = await grid.requestJson<SandboxRecord>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/pause`,
          ...opts,
        });
        return data;
      },
      resume: async (sandboxId: string, opts?: RequestOptions): Promise<SandboxRecord> => {
        const { data } = await grid.requestJson<SandboxRecord>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/resume`,
          ...opts,
        });
        return data;
      },
      checkpoint: async (sandboxId: string, opts?: RequestOptions): Promise<SandboxRecord> => {
        const { data } = await grid.requestJson<SandboxRecord>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/checkpoint`,
          ...opts,
        });
        return data;
      },
      upgradeOpenShell: async (
        sandboxId: string,
        req?: UpgradeOpenShellRequest,
        opts?: RequestOptions,
      ): Promise<SandboxRecord> => {
        const { data } = await grid.requestJson<SandboxRecord>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/upgrade-openshell`,
          body: { targetTier: req?.targetTier ?? "dedicated_openshell_c4a" },
          ...opts,
        });
        return data;
      },
      listNetworks: async (opts?: RequestOptions): Promise<SandboxNetworkListResponse> => {
        const { data } = await grid.requestJson<SandboxNetworkListResponse>({
          method: "GET",
          path: "/v1/sandboxes/networks",
          ...opts,
        });
        return data;
      },
      createNetwork: async (
        req: CreateSandboxNetworkRequest,
        opts?: RequestOptions,
      ): Promise<SandboxNetworkRecord> => {
        const { data } = await grid.requestJson<SandboxNetworkRecord>({
          method: "POST",
          path: "/v1/sandboxes/networks",
          body: {
            name: req.name,
            rules: req.rules ?? [],
          },
          idempotent: true,
          ...opts,
        });
        return data;
      },
      listTunnels: async (sandboxId: string, opts?: RequestOptions): Promise<SandboxTunnelListResponse> => {
        const { data } = await grid.requestJson<SandboxTunnelListResponse>({
          method: "GET",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/tunnels`,
          ...opts,
        });
        return data;
      },
      createTunnel: async (
        sandboxId: string,
        req: CreateSandboxTunnelRequest,
        opts?: RequestOptions,
      ): Promise<SandboxTunnelRecord> => {
        const { data } = await grid.requestJson<SandboxTunnelRecord>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/tunnels`,
          body: {
            targetPort: req.targetPort,
            requireAuth: req.requireAuth ?? true,
          },
          ...opts,
        });
        return data;
      },
      sshToken: async (
        sandboxId: string,
        req?: SandboxSshTokenRequest,
        opts?: RequestOptions,
      ): Promise<SandboxSshTokenResponse> => {
        let body: Record<string, unknown> | undefined;
        if (req !== undefined) {
          body = { ...req };
          if (req.allowedCidrs !== undefined) {
            body.allowedCidrs = validateCidrAllowlist(req.allowedCidrs, "allowedCidrs", true);
          }
        }
        const { data } = await grid.requestJson<SandboxSshTokenResponse>({
          method: "POST",
          path: `/v1/sandboxes/${encodeURIComponent(sandboxId)}/ssh-token`,
          ...(body !== undefined ? { body } : {}),
          ...opts,
        });
        return data;
      },
      capabilities: async (opts?: RequestOptions): Promise<SandboxCapabilitiesResponse> => {
        const { data } = await grid.requestJson<SandboxCapabilitiesResponse>({
          method: "GET",
          path: "/v1/sandboxes/capabilities",
          ...opts,
        });
        return data;
      },
    };
  }

  get computePods() {
    const grid = this.gridTransport;
    return {
      availability: async (
        params?: ComputePodAvailabilityQuery,
        opts?: RequestOptions,
      ): Promise<ComputePodAvailabilityResponse> => {
        const query: Record<string, string | number | boolean | undefined> = {};
        if (params?.computeKind) query.computeKind = params.computeKind;
        if (params?.capacityType) query.capacityType = params.capacityType;
        if (params?.cloud) query.cloud = params.cloud;
        if (params?.residency) query.residency = params.residency;
        if (params?.sku) query.sku = params.sku;
        if (params?.skuId) query.sku_id = params.skuId;
        if (params?.availableOnly !== undefined) query.availableOnly = params.availableOnly;
        if (params?.includeQuoteTokens !== undefined) query.includeQuoteTokens = params.includeQuoteTokens;
        if (params?.placementZone) query.placement_zone = params.placementZone;
        if (params?.allowSpot !== undefined) query.allow_spot = params.allowSpot;
        if (params?.allowExternalMarketplaceOverflow !== undefined) {
          query.allowExternalMarketplaceOverflow = params.allowExternalMarketplaceOverflow;
        }
        const { data } = await grid.requestJson<ComputePodAvailabilityResponse>({
          method: "GET",
          path: "/v1/compute/availability",
          query: Object.keys(query).length ? query : undefined,
          ...opts,
        });
        return data;
      },
      create: async (req: CreateComputePodRequest, opts?: RequestOptions): Promise<ComputePodRecord> => {
        validateComputePodCreateAllowlists(req);
        const payload: CreateComputePodRequest = {
          ...req,
          interruptionPolicy: req.interruptionPolicy ?? "terminate",
        };
        const { data } = await grid.requestJson<ComputePodRecord>({
          method: "POST",
          path: "/v1/compute/pods",
          body: payload,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      list: async (params?: ComputePodListQuery, opts?: RequestOptions): Promise<ComputePodListResponse> => {
        const query: Record<string, string | number | undefined> = {};
        if (params?.status) query.status = params.status;
        if (params?.computeKind) query.computeKind = params.computeKind;
        if (params?.capacityType) query.capacityType = params.capacityType;
        if (params?.cloud) query.cloud = params.cloud;
        if (params?.region) query.region = params.region;
        if (params?.limit !== undefined) query.limit = params.limit;
        const { data } = await grid.requestJson<ComputePodListResponse>({
          method: "GET",
          path: "/v1/compute/pods",
          query: Object.keys(query).length ? query : undefined,
          ...opts,
        });
        return data;
      },
      get: async (podId: string, opts?: RequestOptions): Promise<ComputePodRecord> => {
        const { data } = await grid.requestJson<ComputePodRecord>({
          method: "GET",
          path: `/v1/compute/pods/${encodeURIComponent(podId)}`,
          ...opts,
        });
        return data;
      },
      delete: async (podId: string, opts?: RequestOptions): Promise<ComputePodRecord> => {
        const { data } = await grid.requestJson<ComputePodRecord>({
          method: "DELETE",
          path: `/v1/compute/pods/${encodeURIComponent(podId)}`,
          ...opts,
        });
        return data;
      },
      exec: async (
        podId: string,
        req: ComputePodExecRequest,
        opts?: RequestOptions,
      ): Promise<ComputePodExecResponse> => {
        const body: Record<string, unknown> = {
          command: req.command,
          workdir: req.workdir ?? "/workspace",
          timeoutSeconds: req.timeoutSeconds ?? 60,
        };
        if (req.env !== undefined) {
          body.env = req.env;
        }
        const { data } = await grid.requestJson<ComputePodExecResponse>({
          method: "POST",
          path: `/v1/compute/pods/${encodeURIComponent(podId)}/exec`,
          body,
          ...opts,
        });
        return data;
      },
      logs: async (
        podId: string,
        params?: ComputePodLogsQuery,
        opts?: RequestOptions,
      ): Promise<ComputePodLogsResponse> => {
        const query: Record<string, string | number | boolean | undefined> = {};
        if (params?.tailLines !== undefined) query.tailLines = params.tailLines;
        if (params?.sinceSeconds !== undefined) query.sinceSeconds = params.sinceSeconds;
        if (params?.timestamps !== undefined) query.timestamps = params.timestamps;
        if (params?.container) query.container = params.container;
        const { data } = await grid.requestJson<ComputePodLogsResponse>({
          method: "GET",
          path: `/v1/compute/pods/${encodeURIComponent(podId)}/logs`,
          query: Object.keys(query).length ? query : undefined,
          ...opts,
        });
        return data;
      },
      ports: async (podId: string, opts?: RequestOptions): Promise<ComputePodPortsResponse> => {
        const { data } = await grid.requestJson<ComputePodPortsResponse>({
          method: "GET",
          path: `/v1/compute/pods/${encodeURIComponent(podId)}/ports`,
          ...opts,
        });
        return data;
      },
      sshToken: async (
        podId: string,
        req?: ComputePodSshTokenRequest,
        opts?: RequestOptions,
      ): Promise<ComputePodSshTokenResponse> => {
        let body: Record<string, unknown> | undefined;
        if (req !== undefined) {
          body = { ...req };
          if (req.allowedCidrs !== undefined) {
            body.allowedCidrs = validateCidrAllowlist(req.allowedCidrs, "allowedCidrs", true);
          }
        }
        const { data } = await grid.requestJson<ComputePodSshTokenResponse>({
          method: "POST",
          path: `/v1/compute/pods/${encodeURIComponent(podId)}/ssh-token`,
          ...(body !== undefined ? { body } : {}),
          ...opts,
        });
        return data;
      },
      listTunnels: async (podId: string, opts?: RequestOptions): Promise<ComputePodTunnelListResponse> => {
        const { data } = await grid.requestJson<ComputePodTunnelListResponse>({
          method: "GET",
          path: `/v1/compute/pods/${encodeURIComponent(podId)}/tunnels`,
          ...opts,
        });
        return data;
      },
      createTunnel: async (
        podId: string,
        req: CreateComputePodTunnelRequest,
        opts?: RequestOptions,
      ): Promise<ComputePodTunnelRecord> => {
        validateComputePodTunnelAllowlists(req);
        const { data } = await grid.requestJson<ComputePodTunnelRecord>({
          method: "POST",
          path: `/v1/compute/pods/${encodeURIComponent(podId)}/tunnels`,
          body: req,
          ...opts,
        });
        return data;
      },
    };
  }

  get scheduler() {
    const grid = this.gridTransport;
    return {
      quote: async (req: SchedulerQuoteRequest, opts?: RequestOptions): Promise<SchedulerQuoteResponse> => {
        const { data } = await grid.requestJson<SchedulerQuoteResponse>({
          method: "POST",
          path: "/v1/scheduler/quote",
          body: req,
          ...opts,
        });
        return data;
      },
      availability: async (
        params?: SchedulerAvailabilityQuery,
        opts?: RequestOptions,
      ): Promise<SchedulerAvailabilityResponse> => {
        const query: Record<string, string | number | boolean | undefined> = {};
        const skuId = params?.sku_id ?? params?.skuId;
        if (skuId) query.sku_id = skuId;
        if (params?.sku) query.sku = params.sku;
        const zone = params?.placement_zone ?? params?.zone ?? params?.placementZone;
        if (zone) query.placement_zone = zone;
        if (params?.regions !== undefined) {
          const regionStr = Array.isArray(params.regions) ? params.regions.join(",") : params.regions;
          if (regionStr.trim()) query.regions = regionStr;
        }
        if (params?.cloud) query.cloud = params.cloud;
        if (params?.objective) query.objective = params.objective;
        const workloadKind = params?.workload_kind ?? params?.workloadKind;
        if (workloadKind) query.workload_kind = workloadKind;
        const units = params?.units_requested ?? params?.unitsRequested;
        if (units !== undefined) query.units_requested = units;
        const gpus = params?.gpus_per_unit ?? params?.gpusPerUnit;
        if (gpus !== undefined) query.gpus_per_unit = gpus;
        const vcpus = params?.vcpus_per_unit ?? params?.vcpusPerUnit;
        if (vcpus !== undefined) query.vcpus_per_unit = vcpus;
        const allowSpot = params?.allow_spot ?? params?.allowSpot;
        if (allowSpot !== undefined) query.allow_spot = allowSpot;
        const sovereignP0b = params?.sovereign_p0b ?? params?.sovereignP0b;
        if (sovereignP0b !== undefined) query.sovereign_p0b = sovereignP0b;
        const maxRtt = params?.max_rtt_ms ?? params?.maxRttMs;
        if (maxRtt !== undefined) query.max_rtt_ms = maxRtt;
        if (params?.computeKind) query.computeKind = params.computeKind;
        if (params?.capacityType) query.capacityType = params.capacityType;
        if (params?.residency) query.residency = params.residency;
        if (params?.availableOnly !== undefined) query.availableOnly = params.availableOnly;
        if (params?.allowExternalMarketplaceOverflow !== undefined) {
          query.allowExternalMarketplaceOverflow = params.allowExternalMarketplaceOverflow;
        }
        const { data } = await grid.requestJson<SchedulerAvailabilityResponse>({
          method: "GET",
          path: "/v1/compute/availability",
          query: Object.keys(query).length ? query : undefined,
          ...opts,
        });
        return data;
      },
    };
  }

  get training() {
    const grid = this.gridTransport;
    return {
      list: async (opts?: RequestOptions): Promise<TrainingJobListResponse> => {
        const { data } = await grid.requestJson<TrainingJobListResponse>({
          method: "GET",
          path: "/v1/training/jobs",
          ...opts,
        });
        return data;
      },
      get: async (jobId: string, opts?: RequestOptions): Promise<TrainingJobRecord> => {
        const { data } = await grid.requestJson<TrainingJobRecord>({
          method: "GET",
          path: `/v1/training/jobs/${encodeURIComponent(jobId)}`,
          ...opts,
        });
        return data;
      },
      submit: async (req: SubmitTrainingJobRequest, opts?: RequestOptions): Promise<TrainingJobRecord> => {
        const { data } = await grid.requestJson<TrainingJobRecord>({
          method: "POST",
          path: "/v1/training/jobs",
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      pause: async (
        jobId: string,
        req?: PauseTrainingJobRequest,
        opts?: RequestOptions,
      ): Promise<TrainingJobRecord> => {
        const { data } = await grid.requestJson<TrainingJobRecord>({
          method: "POST",
          path: `/v1/training/jobs/${encodeURIComponent(jobId)}:pause`,
          body: { reason: req?.reason ?? null },
          ...opts,
        });
        return data;
      },
      resume: async (jobId: string, opts?: RequestOptions): Promise<TrainingJobRecord> => {
        const { data } = await grid.requestJson<TrainingJobRecord>({
          method: "POST",
          path: `/v1/training/jobs/${encodeURIComponent(jobId)}:resume`,
          ...opts,
        });
        return data;
      },
      cancel: async (jobId: string, opts?: RequestOptions): Promise<TrainingJobRecord> => {
        const { data } = await grid.requestJson<TrainingJobRecord>({
          method: "POST",
          path: `/v1/training/jobs/${encodeURIComponent(jobId)}:cancel`,
          ...opts,
        });
        return data;
      },
      events: async (jobId: string, opts?: RequestOptions): Promise<TrainingEventsResponse> => {
        const { data } = await grid.requestJson<TrainingEventsResponse>({
          method: "GET",
          path: `/v1/training/jobs/${encodeURIComponent(jobId)}/events`,
          ...opts,
        });
        return data;
      },
      checkpoints: async (jobId: string, opts?: RequestOptions): Promise<TrainingCheckpointsResponse> => {
        const { data } = await grid.requestJson<TrainingCheckpointsResponse>({
          method: "GET",
          path: `/v1/training/jobs/${encodeURIComponent(jobId)}/checkpoints`,
          ...opts,
        });
        return data;
      },
      datasets: {
        list: async (opts?: RequestOptions): Promise<TrainingDatasetListResponse> => {
          const { data } = await grid.requestJson<TrainingDatasetListResponse>({
            method: "GET",
            path: "/v1/training/datasets",
            ...opts,
          });
          return data;
        },
        get: async (datasetId: string, opts?: RequestOptions): Promise<TrainingDatasetRecord> => {
          const { data } = await grid.requestJson<TrainingDatasetRecord>({
            method: "GET",
            path: `/v1/training/datasets/${encodeURIComponent(datasetId)}`,
            ...opts,
          });
          return data;
        },
      },
      plans: {
        list: async (opts?: RequestOptions): Promise<TrainingPlanListResponse> => {
          const { data } = await grid.requestJson<TrainingPlanListResponse>({
            method: "GET",
            path: "/v1/training/plans",
            ...opts,
          });
          return data;
        },
        get: async (planId: string, opts?: RequestOptions): Promise<TrainingPlanRecord> => {
          const { data } = await grid.requestJson<TrainingPlanRecord>({
            method: "GET",
            path: `/v1/training/plans/${encodeURIComponent(planId)}`,
            ...opts,
          });
          return data;
        },
        approve: async (
          planId: string,
          req?: ApproveTrainingPlanRequest,
          opts?: RequestOptions,
        ): Promise<TrainingPlanRecord> => {
          const body = req?.notes !== undefined ? { notes: req.notes } : {};
          const { data } = await grid.requestJson<TrainingPlanRecord>({
            method: "POST",
            path: `/v1/training/plans/${encodeURIComponent(planId)}:approve`,
            body,
            ...opts,
          });
          return data;
        },
        submit: async (planId: string, opts?: RequestOptions): Promise<TrainingPlanRecord> => {
          const { data } = await grid.requestJson<TrainingPlanRecord>({
            method: "POST",
            path: `/v1/training/plans/${encodeURIComponent(planId)}:submit`,
            ...opts,
          });
          return data;
        },
      },
    };
  }

  get evals() {
    const grid = this.gridTransport;
    return {
      list: async (opts?: RequestOptions): Promise<HostedEvalListResponse> => {
        const { data } = await grid.requestJson<HostedEvalListResponse>({
          method: "GET",
          path: "/v1/evaluations/hosted",
          ...opts,
        });
        return data;
      },
      run: async (req: HostedEvalRunRequest, opts?: RequestOptions): Promise<HostedEvalRunRecord> => {
        const { data } = await grid.requestJson<HostedEvalRunRecord>({
          method: "POST",
          path: "/v1/evaluations/hosted",
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      score: async (req: NonGenerativeEvalRequest, opts?: RequestOptions): Promise<NonGenerativeEvalResponse> => {
        const { data } = await grid.requestJson<NonGenerativeEvalResponse>({
          method: "POST",
          path: "/v1/evaluations",
          body: req,
          ...opts,
        });
        return data;
      },
      leaderboard: async (
        params?: EvalLeaderboardQuery,
        opts?: RequestOptions,
      ): Promise<EvalLeaderboardResponse> => {
        const { data } = await grid.requestJson<EvalLeaderboardResponse>({
          method: "GET",
          path: "/v1/evaluations/leaderboard",
          query: params?.environmentSlug ? { environmentSlug: params.environmentSlug } : undefined,
          ...opts,
        });
        return data;
      },
    };
  }

  get traces() {
    const grid = this.gridTransport;
    return {
      list: async (params?: TraceListQuery, opts?: RequestOptions): Promise<TraceListResponse> => {
        const { data } = await grid.requestJson<TraceListResponse>({
          method: "GET",
          path: "/v1/traces",
          query: params
            ? {
                source: params.source,
                maxReward: params.maxReward,
                limit: params.limit,
              }
            : undefined,
          ...opts,
        });
        return data;
      },
      ingest: async (req: IngestTraceRequest, opts?: RequestOptions): Promise<TraceRecord> => {
        const { data } = await grid.requestJson<TraceRecord>({
          method: "POST",
          path: "/v1/traces",
          body: req,
          ...opts,
        });
        return data;
      },
      promote: async (
        traceId: string,
        req: PromoteTraceRequest,
        opts?: RequestOptions,
      ): Promise<PromoteTraceResponse> => {
        const { data } = await grid.requestJson<PromoteTraceResponse>({
          method: "POST",
          path: `/v1/traces/${encodeURIComponent(traceId)}/promote`,
          body: req,
          ...opts,
        });
        return data;
      },
    };
  }

  get volumes() {
    const grid = this.gridTransport;
    return {
      list: async (params?: VolumeListQuery, opts?: RequestOptions): Promise<VolumeListResponse> => {
        const { data } = await grid.requestJson<VolumeListResponse>({
          method: "GET",
          path: "/v1/volumes",
          query: params ? { limit: params.limit, after: params.after } : undefined,
          ...opts,
        });
        return data;
      },
      create: async (req: CreateVolumeRequest, opts?: RequestOptions): Promise<VolumeRecord> => {
        const { data } = await grid.requestJson<VolumeRecord>({
          method: "POST",
          path: "/v1/volumes",
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      delete: async (volumeId: string, opts?: RequestOptions): Promise<VolumeDeleteResponse> => {
        const { data } = await grid.requestJson<VolumeDeleteResponse>({
          method: "DELETE",
          path: `/v1/volumes/${encodeURIComponent(volumeId)}`,
          ...opts,
        });
        return data;
      },
    };
  }

  get templates() {
    const grid = this.gridTransport;
    return {
      list: async (opts?: RequestOptions): Promise<TemplateListResponse> => {
        const { data } = await grid.requestJson<TemplateListResponse>({
          method: "GET",
          path: "/v1/templates",
          ...opts,
        });
        return data;
      },
      get: async (
        templateId: string,
        params?: TemplateGetQuery,
        opts?: RequestOptions,
      ): Promise<TemplateRecord> => {
        const { data } = await grid.requestJson<TemplateRecord>({
          method: "GET",
          path: `/v1/templates/${encodeTemplatePath(templateId)}`,
          query: params?.version ? { version: params.version } : undefined,
          ...opts,
        });
        return data;
      },
      dryRun: async (
        templateId: string,
        spec?: TemplateDryRunRequest,
        opts?: RequestOptions,
      ): Promise<TemplateDryRunResponse> => {
        const { data } = await grid.requestJson<TemplateDryRunResponse>({
          method: "POST",
          path: `/v1/templates/${encodeTemplatePath(templateId)}:dry-run`,
          body: spec ?? {},
          ...opts,
        });
        return data;
      },
    };
  }

  get apps() {
    const grid = this.gridTransport;
    return {
      list: async (opts?: RequestOptions): Promise<HostedAppListResponse> => {
        const { data } = await grid.requestJson<HostedAppListResponse>({
          method: "GET",
          path: "/v1/agents/apps",
          ...opts,
        });
        return data;
      },
      get: async (slug: string, opts?: RequestOptions): Promise<HostedAppRecord> => {
        const { data } = await grid.requestJson<HostedAppRecord>({
          method: "GET",
          path: `/v1/agents/apps/${encodeURIComponent(slug)}`,
          ...opts,
        });
        return data;
      },
      approvals: async (slug: string, opts?: RequestOptions): Promise<HostedAppApprovalsResponse> => {
        const { data } = await grid.requestJson<HostedAppApprovalsResponse>({
          method: "GET",
          path: `/v1/agents/apps/${encodeURIComponent(slug)}/approvals`,
          ...opts,
        });
        return data;
      },
      decide: async (
        slug: string,
        approvalId: string,
        req: HostedAppApprovalDecisionRequest,
        opts?: RequestOptions,
      ): Promise<HostedAppApprovalDecisionResponse> => {
        const body: Record<string, unknown> = { decision: req.decision };
        const notes = req.note ?? req.notes;
        if (notes !== undefined) {
          body.notes = notes;
        }
        const { data } = await grid.requestJson<HostedAppApprovalDecisionResponse>({
          method: "POST",
          path: `/v1/agents/apps/${encodeURIComponent(slug)}/approvals/${encodeURIComponent(approvalId)}/decide`,
          body,
          ...opts,
        });
        return data;
      },
    };
  }

  get compute() {
    const grid = this.gridTransport;
    return {
      skus: async (params?: ComputeSkuQuery, opts?: RequestOptions): Promise<ComputeSkuListResponse> => {
        const { data } = await grid.requestJson<ComputeSkuListResponse>({
          method: "GET",
          path: "/v1/clusters/on-demand/skus",
          query: params?.availableOnly !== undefined ? { available_only: params.availableOnly } : undefined,
          ...opts,
        });
        return data;
      },
      list: async (opts?: RequestOptions): Promise<ComputeAllocationListResponse> => {
        const { data } = await grid.requestJson<ComputeAllocationListResponse>({
          method: "GET",
          path: "/v1/clusters/on-demand",
          ...opts,
        });
        return data;
      },
      launch: async (req: ComputeLaunchRequest, opts?: RequestOptions): Promise<ComputeAllocationRecord> => {
        const { data } = await grid.requestJson<ComputeAllocationRecord>({
          method: "POST",
          path: "/v1/clusters/on-demand/launch",
          body: req,
          idempotent: true,
          ...opts,
        });
        return data;
      },
      exec: async (
        allocationId: string,
        req: ComputeExecRequest,
        opts?: RequestOptions,
      ): Promise<ComputeExecResponse> => {
        const { data } = await grid.requestJson<ComputeExecResponse>({
          method: "POST",
          path: `/v1/clusters/on-demand/${encodeURIComponent(allocationId)}/exec`,
          body: {
            command: req.command,
            nodeIndex: req.nodeIndex ?? 0,
            timeoutSeconds: req.timeoutSeconds ?? 120,
          },
          ...opts,
        });
        return data;
      },
      terminate: async (allocationId: string, opts?: RequestOptions): Promise<ComputeTerminateResponse> => {
        const { data } = await grid.requestJson<ComputeTerminateResponse>({
          method: "DELETE",
          path: `/v1/clusters/on-demand/${encodeURIComponent(allocationId)}`,
          ...opts,
        });
        return data;
      },
    };
  }

  get webhooks() {
    const grid = this.gridTransport;
    return {
      status: async (opts?: RequestOptions): Promise<WebhookStatusResponse> => {
        const { data } = await grid.requestJson<WebhookStatusResponse>({
          method: "GET",
          path: "/v1/webhooks/quota",
          ...opts,
        });
        return data;
      },
      set: async (url: string, opts?: RequestOptions): Promise<WebhookRegisterResponse> => {
        const { data } = await grid.requestJson<WebhookRegisterResponse>({
          method: "POST",
          path: "/v1/webhooks/quota",
          body: { url },
          ...opts,
        });
        return data;
      },
      test: async (opts?: RequestOptions): Promise<WebhookTestResponse> => {
        const { data } = await grid.requestJson<WebhookTestResponse>({
          method: "POST",
          path: "/v1/webhooks/quota/test",
          ...opts,
        });
        return data;
      },
    };
  }

  get audit() {
    const grid = this.gridTransport;
    return {
      export: async (params?: AuditExportQuery, opts?: RequestOptions): Promise<string> => {
        const format = params?.format ?? "csv";
        if (format !== "csv" && format !== "jsonl") {
          throw new Error(`Unsupported audit export format '${String(format)}'; expected 'csv' or 'jsonl'.`);
        }
        const accept = format === "jsonl" ? "application/x-ndjson" : "text/csv";
        const { data } = await grid.requestText({
          method: "GET",
          path: "/v1/audit/export",
          query: { format },
          ...opts,
          headers: { Accept: accept, ...(opts?.headers ?? {}) },
        });
        return data;
      },
    };
  }

  get policy() {
    const grid = this.gridTransport;
    const getPolicy = async (domain: PolicyDomain = "governance", opts?: RequestOptions): Promise<PolicyDocument> => {
      const { data } = await grid.requestJson<PolicyDocument>({
        method: "GET",
        path: resolvePolicyPath(domain),
        ...opts,
      });
      return data;
    };

    return {
      get: getPolicy,
      diff: async (
        proposed: PolicyDocument,
        domain: PolicyDomain = "governance",
        opts?: RequestOptions,
      ): Promise<PolicyDiffResult> => {
        const current = await getPolicy(domain, opts);
        return diffPolicyDocuments(domain, current, proposed);
      },
      set: async (
        policy: PolicyDocument,
        domain: PolicyDomain = "governance",
        opts?: RequestOptions,
      ): Promise<PolicyDocument> => {
        const { data } = await grid.requestJson<PolicyDocument>({
          method: "PUT",
          path: resolvePolicyPath(domain),
          body: policy,
          ...opts,
        });
        return data;
      },
    };
  }

  get health() {
    const api = this.apiTransport;
    const grid = this.gridTransport;
    const auth = this.authTransport;
    return {
      check: async (opts?: RequestOptions): Promise<HealthCheckResult> => {
        const [apiHealth, gridHealth, authHealth] = await Promise.all([
          probeEndpointHealth(api, opts),
          probeEndpointHealth(grid, opts),
          probeEndpointHealth(auth, opts),
        ]);
        return {
          ok: apiHealth.ok && gridHealth.ok && authHealth.ok,
          api: apiHealth,
          grid: gridHealth,
          auth: authHealth,
        };
      },
      publicStatus: async (opts?: RequestOptions): Promise<PublicStatusResponse> => {
        const { data } = await grid.requestJson<PublicStatusResponse>({
          method: "GET",
          path: "/v1/status/public",
          ...opts,
        });
        return data;
      },
    };
  }
}
