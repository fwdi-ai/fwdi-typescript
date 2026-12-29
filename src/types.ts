/**
 * Public API v1 types for Forward Intelligence (`api.fwdi.ai`, `bff.fwdi.ai`, and `auth.fwdi.ai`).
 *
 * Open enum unions include `(string & {})` for forward compatibility with new
 * server-side statuses and fields.
 */

export type ErrorCode =
  | "AUTH_REQUIRED"
  | "INVALID_TOKEN"
  | "TOKEN_EXPIRED"
  | "TOKEN_REVOKED"
  | "WRONG_AUDIENCE"
  | "MISSING_SCOPE"
  | "HUMAN_ONLY_OPERATION"
  | "INSUFFICIENT_ROLE"
  | "ENTITLEMENT_REQUIRED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "IDEMPOTENCY_CONFLICT"
  | "PRECONDITION_FAILED"
  | "VALIDATION_ERROR"
  | "INVALID_CURSOR"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR"
  | (string & {});

export interface ErrorResponse {
  detail?: unknown;
  code: ErrorCode;
  message: string;
  requestId: string;
  retryable: boolean;
  missingScope?: string | null;
  retryAfterSeconds?: number | null;
}

export interface PaginationMeta {
  nextCursor?: string | null;
  hasMore?: boolean;
}

export interface LifecycleWaitOptions {
  terminalStates?: string[];
  maxPolls?: number;
  signal?: AbortSignal;
}

export type DeploymentStatus =
  | "pending"
  | "scaling"
  | "running"
  | "degraded"
  | "failed"
  | "deleted"
  | (string & {});

export type ModelTier =
  | "serverless"
  | "dedicated"
  | "private"
  | "reserved"
  | "on_demand"
  | (string & {});

export interface DeploymentRecord {
  id: string;
  tenantId: string;
  name: string;
  modelId: string;
  tier: ModelTier;
  status: DeploymentStatus;
  gpuCount: number;
  tensorParallelSize: number;
  maxModelLen?: number | null;
  minReplicas?: number | null;
  maxReplicas?: number | null;
  alias: string;
  desiredGeneration: number;
  observedGeneration?: number | null;
  externalId?: string | null;
  labels?: Record<string, string>;
  desiredState?: string | null;
  observedState?: string | null;
  etag?: string | null;
  clusterId?: string | null;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface CreateDeploymentRequest {
  name: string;
  modelId: string;
  tier: ModelTier;
  gpuCount?: number;
  tensorParallelSize?: number;
  maxModelLen?: number;
  minReplicas?: number;
  maxReplicas?: number;
  externalId?: string;
  labels?: Record<string, string>;
  clusterId?: string;
  hfRepo?: string;
  pinnedVersion?: string;
  nodePool?: string;
  networkProfileId?: string;
  slaClass?: string;
}

export interface UpdateDeploymentRequest {
  gpuCount?: number;
  tensorParallelSize?: number;
  maxModelLen?: number;
  minReplicas?: number;
  maxReplicas?: number;
  labels?: Record<string, string>;
}

export interface DeploymentListResponse extends PaginationMeta {
  deployments: DeploymentRecord[];
}

export interface ModelRecord {
  id: string;
  object?: string;
  owned_by?: string;
  [key: string]: unknown;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool" | (string & {});
  content: string | Array<Record<string, unknown>>;
  name?: string;
  tool_call_id?: string;
}

export interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  stream?: boolean;
  tools?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface ChatCompletionResponse {
  id: string;
  object: string;
  model: string;
  choices: Array<{
    index: number;
    message: ChatMessage;
    finish_reason?: string | null;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  [key: string]: unknown;
}

export interface ChatCompletionChunk {
  id?: string;
  model?: string;
  choices?: Array<{
    index: number;
    delta?: Partial<ChatMessage>;
    finish_reason?: string | null;
  }>;
  usage?: Record<string, unknown>;
  [key: string]: unknown;
}

// --- Serverless Inference Messages API (/v1/messages) ---

export interface MessageContentBlock {
  type: "text" | "image" | "tool_use" | "tool_result" | (string & {});
  text?: string;
  [key: string]: unknown;
}

export interface MessageParam {
  role: "user" | "assistant" | (string & {});
  content: string | MessageContentBlock[];
  [key: string]: unknown;
}

export interface MessageCreateRequest {
  model: string;
  max_tokens: number;
  messages: MessageParam[];
  system?: string | MessageContentBlock[];
  temperature?: number;
  top_p?: number;
  top_k?: number;
  stop_sequences?: string[];
  stream?: boolean;
  tools?: Array<Record<string, unknown>>;
  tool_choice?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface MessageCreateResponse {
  id: string;
  type: string;
  role: "assistant" | (string & {});
  model: string;
  content: MessageContentBlock[];
  stop_reason?: string | null;
  stop_sequence?: string | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

// --- Batch Jobs ---

export type BatchJobPriority = "standard" | "priority" | (string & {});

export interface CreateBatchJobRequest {
  modelId: string;
  inputUri: string;
  outputUri: string;
  priority?: BatchJobPriority;
  idempotencyKey?: string;
  clusterId?: string;
  inputFileId?: string;
  [key: string]: unknown;
}

export interface CreateFileBatchRequest {
  input_file_id: string;
  endpoint?: string;
  completion_window?: string;
  metadata?: Record<string, string>;
  [key: string]: unknown;
}

export interface BatchJobRecord {
  id: string;
  status: string;
  modelId?: string;
  inputUri?: string;
  outputUri?: string;
  priority?: BatchJobPriority;
  clusterId?: string | null;
  inputFileId?: string | null;
  outputFileId?: string | null;
  errorFileId?: string | null;
  requestCounts?: {
    total?: number;
    completed?: number;
    failed?: number;
  };
  createdAt?: string;
  updatedAt?: string;
  error?: string | null;
  [key: string]: unknown;
}

export interface BatchJobListResponse extends PaginationMeta {
  jobs?: BatchJobRecord[];
  data?: BatchJobRecord[];
}

// --- Agents ---

export interface AgentDelegateRequest {
  agent_id?: string;
  goal: string;
  tools?: string[];
  grounding?: string;
  latency_class?: string;
  budget?: { max_acu?: number; max_wall_clock_s?: number; [key: string]: unknown };
  context?: Record<string, unknown>;
}

export interface AgentEstimateRequest {
  goal: string;
  tools?: string[];
  tier_policy?: string;
  history_length?: number;
}

export interface AgentEstimateResponse {
  estimated_acu?: number;
  estimated_usd?: number;
  recommended_tier?: string;
  [key: string]: unknown;
}

export interface AgentCatalogEntry {
  id?: string;
  agent_id?: string;
  name?: string;
  description?: string;
  tools?: string[];
  [key: string]: unknown;
}

export interface AgentCatalogResponse {
  agents?: AgentCatalogEntry[];
  catalog?: AgentCatalogEntry[];
  [key: string]: unknown;
}

export interface AgentRunRecord {
  run_id?: string;
  runId?: string;
  id?: string;
  status: string;
  [key: string]: unknown;
}

export interface AgentRunListResponse extends PaginationMeta {
  runs?: AgentRunRecord[];
  items?: AgentRunRecord[];
  [key: string]: unknown;
}

export interface AgentReceiptRecord {
  run_id?: string;
  runId?: string;
  status?: string;
  total_acu?: number;
  total_usd?: number;
  [key: string]: unknown;
}

export interface AgentResumeRequest {
  decision: "approve" | "reject" | "modify" | (string & {});
  note?: string;
}

// --- Service Accounts & OIDC Federation ---

export interface ServiceAccountRecord {
  service_account_id: string;
  organization_id: string;
  name: string;
  description?: string | null;
  owner_contact: string;
  scopes: string[];
  status: string;
  active: boolean;
  credentials?: ServiceAccountCredentialRecord[];
  federation_rules?: FederationRuleRecord[];
  created_at?: string;
  updated_at?: string;
  last_used_at?: string | null;
  [key: string]: unknown;
}

export interface ServiceAccountCredentialRecord {
  credential_id: string;
  service_account_id: string;
  name: string;
  key_prefix: string;
  active: boolean;
  expires_at: string;
  revoked_at?: string | null;
  last_used_at?: string | null;
  [key: string]: unknown;
}

export interface FederationRuleRecord {
  rule_id: string;
  service_account_id: string;
  name: string;
  provider: "github_actions" | "kubernetes" | "oidc" | (string & {});
  issuer: string;
  audience: string;
  subject_match: Record<string, unknown>;
  active: boolean;
  [key: string]: unknown;
}

export interface ServiceAccountListResponse {
  service_accounts: ServiceAccountRecord[];
  total?: number;
}

export interface CreateServiceAccountRequest {
  name: string;
  owner_contact: string;
  scopes: string[];
  description?: string;
  issue_initial_credential?: boolean;
  credential_name?: string;
  expires_in_days?: number;
}

export interface CreateServiceAccountResponse {
  service_account: ServiceAccountRecord;
  credential?: ServiceAccountCredentialRecord | null;
  client_secret?: string | null;
}

export interface UpdateServiceAccountRequest {
  name?: string;
  description?: string | null;
  owner_contact?: string;
  scopes?: string[];
}

export interface ServiceAccountDeleteResponse {
  status: string;
  service_account_id?: string;
  [key: string]: unknown;
}

export interface ServiceAccountCredentialListResponse {
  credentials: ServiceAccountCredentialRecord[];
  total: number;
}

export interface CreateServiceAccountCredentialRequest {
  name?: string;
  expires_in_days?: number;
  revoke_credential_id?: string;
}

export interface CreateServiceAccountCredentialResponse {
  credential: ServiceAccountCredentialRecord;
  client_secret: string;
  revoked_credential_id?: string | null;
}

export interface ServiceAccountCredentialRevokeResponse {
  status: string;
  credential_id: string;
  [key: string]: unknown;
}

export interface AddFederationRuleRequest {
  name: string;
  provider: "github_actions" | "kubernetes" | "oidc";
  issuer: string;
  audience: string;
  subject_match: Record<string, unknown>;
  pinned_jwks_json?: Record<string, unknown>;
}

export interface FederationRuleListResponse {
  federation_rules: FederationRuleRecord[];
  total?: number;
}

export interface FederationRuleDeleteResponse {
  status: string;
  rule_id: string;
  [key: string]: unknown;
}

// --- Files ---

export type FilePurpose = "batch" | "batch_output" | "batch_error" | "fine-tune" | "assistants" | "evals" | (string & {});

export interface FileRecord {
  id: string;
  object?: string;
  bytes: number;
  created_at: number;
  filename: string;
  purpose: FilePurpose;
  status?: string;
  status_details?: string | null;
  sha256?: string;
  line_count?: number;
  [key: string]: unknown;
}

export interface FileListResponse {
  object?: string;
  data: FileRecord[];
  [key: string]: unknown;
}

export interface UploadFileRequest {
  filename: string;
  content: Uint8Array | ArrayBuffer | Blob | string;
  purpose?: FilePurpose;
  contentType?: string;
  mode?: "multipart" | "json";
}

export interface FileDeleteResponse {
  id: string;
  object?: string;
  deleted: boolean;
  [key: string]: unknown;
}

// --- Usage ---

export interface UsageQueryParams {
  from?: string;
  to?: string;
}

export interface UsageSummaryResponse {
  totalAcu?: number;
  totalUsd?: number;
  remainingAcu?: number | null;
  includedAcu?: number | null;
  planName?: string | null;
  [key: string]: unknown;
}

export interface UsageAlertRecord {
  id?: string;
  type?: string;
  severity?: string;
  message?: string;
  thresholdPct?: number;
  [key: string]: unknown;
}

export interface UsageAlertsResponse {
  alerts: UsageAlertRecord[];
  [key: string]: unknown;
}

export interface UsageQuotaResponse {
  allowed?: boolean;
  remainingAcu?: number | null;
  includedAcu?: number | null;
  [key: string]: unknown;
}

export interface UsageAuthorizationCheckRequest {
  estimatedAcu?: number;
  estimatedUsd?: number;
  estimatedCredits?: number;
}

export interface UsageAuthorizationCheckResponse {
  allowed: boolean;
  billingUnit?: string;
  estimatedAcu?: number;
  estimatedUsd?: number;
  estimatedCredits?: number;
  remainingAcu?: number | null;
  remainingUsd?: number | null;
  remainingCredits?: number | null;
  reason?: string | null;
  [key: string]: unknown;
}

// --- Workspace API Keys ---

export type ApiKeyPurpose =
  | "inference"
  | "agent"
  | "agent_run"
  | "agent_read"
  | "reimaginer_approve"
  | (string & {});

export interface ApiKeyRecord {
  id: string;
  name: string;
  purpose?: ApiKeyPurpose | null;
  prefix?: string;
  createdAt?: string;
  lastUsedAt?: string | null;
  revokedAt?: string | null;
  [key: string]: unknown;
}

export interface ApiKeyListResponse extends PaginationMeta {
  keys: ApiKeyRecord[];
  [key: string]: unknown;
}

export interface CreateApiKeyRequest {
  name: string;
  purpose?: ApiKeyPurpose;
}

export interface ApiKeyCreateResponse {
  id?: string;
  keyId?: string;
  name?: string;
  purpose?: ApiKeyPurpose | null;
  key?: ApiKeyRecord | string;
  secret?: string;
  apiKey?: string;
  token?: string;
  [key: string]: unknown;
}

export interface RotateApiKeyRequest {
  name: string;
  purpose?: ApiKeyPurpose;
  skipVerify?: boolean;
}

export interface ApiKeyRotateResponse {
  status: "rotated" | "verification_failed_old_key_retained" | (string & {});
  oldKeyId: string;
  oldKeyRevoked: boolean;
  newKeyId: string;
  newKeyMasked: string;
  secret?: string;
  key?: ApiKeyCreateResponse;
  revokeReceipt?: ApiKeyRevokeResponse;
  verification?: Record<string, unknown>;
  verificationError?: string;
}

export interface ApiKeyRevokeResponse {
  id?: string;
  status?: string;
  revoked?: boolean;
  [key: string]: unknown;
}

// --- Dedicated AI Clusters ---

export interface ClusterRecord {
  id: string;
  name?: string;
  status?: string;
  region?: string;
  acceleratorType?: string;
  nodeCount?: number;
  [key: string]: unknown;
}

export interface ClusterListResponse {
  clusters: ClusterRecord[];
  [key: string]: unknown;
}

export interface ClusterKubeconfigQuery {
  authMode?: "workos_oidc" | "token" | "bearer" | (string & {});
}

export interface ClusterKubeconfigResponse {
  clusterId?: string;
  kubeconfig?: string;
  kubeconfigYaml?: string;
  authMode?: string;
  [key: string]: unknown;
}

export interface ClusterAddonRecord {
  addonId?: string;
  id?: string;
  name?: string;
  status?: string;
  version?: string;
  [key: string]: unknown;
}

export interface ClusterAddonsResponse {
  addons?: ClusterAddonRecord[];
  catalog?: ClusterAddonRecord[];
  [key: string]: unknown;
}

export interface ClusterHealthResponse {
  clusterId: string;
  observability: Record<string, unknown>;
  provisioningStatus: Record<string, unknown>;
}

export interface ClusterEventsResponse {
  clusterId?: string;
  logs?: Array<Record<string, unknown> | string>;
  events?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface ClusterSlaQuery {
  environment?: string;
}

export interface ClusterSlaResponse {
  clusterId: string;
  snapshot: Record<string, unknown>;
  reconciliation: Record<string, unknown>;
}

export interface ClusterAuditLogsQuery {
  verb?: string;
  namespace?: string;
  resource?: string;
  user?: string;
  minStatusCode?: number;
  since?: string;
  until?: string;
  limit?: number;
}

export interface ClusterAuditLogEvent {
  auditID?: string;
  verb?: string;
  user?: Record<string, unknown>;
  objectRef?: Record<string, unknown>;
  responseStatus?: Record<string, unknown>;
  requestReceivedTimestamp?: string;
  [key: string]: unknown;
}

export interface ClusterAuditLogsResponse {
  events?: ClusterAuditLogEvent[];
  items?: ClusterAuditLogEvent[];
  [key: string]: unknown;
}

export interface ClusterMaintenanceQuery {
  targetKubernetesTrack?: string;
  targetKubernetesVersion?: string;
  targetVClusterVersion?: string;
  disruptionMode?: string;
  allowMultiHop?: boolean;
}

export interface ClusterMaintenanceResponse {
  clusterId?: string;
  paths?: Array<Record<string, unknown>>;
  upgradePaths?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface ClusterHardwareFaultsQuery {
  status?: string;
  limit?: number;
}

export interface ClusterHardwareFaultRecord {
  id?: string;
  incidentId?: string;
  nodeName?: string;
  status?: string;
  severity?: string;
  [key: string]: unknown;
}

export interface ClusterHardwareFaultsResponse {
  faults?: ClusterHardwareFaultRecord[];
  incidents?: ClusterHardwareFaultRecord[];
  items?: ClusterHardwareFaultRecord[];
  [key: string]: unknown;
}

// --- Sandboxes ---

export interface SandboxRecord {
  id: string;
  name?: string;
  status?: string;
  tier?: string;
  image?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface SandboxListResponse {
  sandboxes: SandboxRecord[];
  [key: string]: unknown;
}

export interface CreateSandboxRequest {
  name?: string;
  image?: string;
  tier?: string;
  cpuCount?: number;
  memoryMb?: number;
  gpuCount?: number;
  networkId?: string;
  env?: Record<string, string>;
  [key: string]: unknown;
}

export interface SandboxExecRequest {
  command: string;
  workdir?: string;
}

export interface SandboxExecResponse {
  exitCode?: number;
  stdout?: string;
  stderr?: string;
  durationMs?: number;
  [key: string]: unknown;
}

export interface SandboxSnapshotRequest {
  name?: string;
}

export interface SandboxSnapshotResponse {
  id?: string;
  snapshotId?: string;
  sandboxId?: string;
  status?: string;
  [key: string]: unknown;
}

export interface SandboxForkRequest {
  count?: number;
  withMemory?: boolean;
  name?: string;
  prefix?: string;
}

export interface SandboxForkResponse {
  sandboxes?: SandboxRecord[];
  forks?: SandboxRecord[];
  [key: string]: unknown;
}

export interface SandboxDeleteResponse {
  id?: string;
  status?: string;
  deleted?: boolean;
  [key: string]: unknown;
}

export type SandboxRuntimeTier =
  | "shared_microvm"
  | "dedicated_openshell_c4"
  | "dedicated_openshell_c4a"
  | "dedicated_openshell_n4a"
  | (string & {});

export interface UpgradeOpenShellRequest {
  targetTier?: SandboxRuntimeTier;
}

export interface SandboxTagRule {
  sourceTag: string;
  targetTag: string;
  port: number;
  protocol?: "tcp" | "udp" | (string & {});
}

export interface CreateSandboxNetworkRequest {
  name: string;
  rules?: SandboxTagRule[];
}

export interface SandboxNetworkRecord {
  id: string;
  tenantId?: string;
  name: string;
  dnsSuffix?: string;
  rules?: SandboxTagRule[];
  createdAt?: string;
  [key: string]: unknown;
}

export interface SandboxNetworkListResponse {
  networks: SandboxNetworkRecord[];
  [key: string]: unknown;
}

export interface CreateSandboxTunnelRequest {
  targetPort: number;
  requireAuth?: boolean;
}

export interface SandboxTunnelRecord {
  id: string;
  sandboxId?: string;
  tenantId?: string;
  targetPort: number;
  httpsUrl?: string;
  requireAuth?: boolean;
  status?: "active" | "closed" | (string & {});
  createdAt?: string;
  [key: string]: unknown;
}

export interface SandboxTunnelListResponse {
  tunnels: SandboxTunnelRecord[];
  [key: string]: unknown;
}

export interface SandboxCapabilitiesResponse {
  criuMemorySnapshotsEnabled?: boolean;
  egressProxyEnabled?: boolean;
  openshellDedicatedPools?: string[];
  gpuSandboxSkus?: string[];
  [key: string]: unknown;
}

// --- Launchpad Compute Pods ---

export type ComputePodKind = "gpu" | "cpu" | (string & {});
export type ComputePodArch = "amd64" | "arm64" | (string & {});
export type ComputePodStatus =
  | "creating"
  | "pending"
  | "provisioning"
  | "running"
  | "preempting"
  | "requeueing"
  | "preempted"
  | "stopping"
  | "stopped"
  | "terminated"
  | "failed"
  | (string & {});
export type ComputePodCapacityType =
  | "spot"
  | "on_demand"
  | "flex_start"
  | "elastic_yield"
  | "auto_cheapest"
  | (string & {});
export type ComputePodBillingMode = "spot" | "on_demand" | (string & {});
export type ComputePodInterruptionPolicy =
  | "terminate"
  | "requeue"
  | "checkpoint_and_requeue"
  | "restart"
  | (string & {});
export type ComputePodCloud = "any" | "gcp" | "aws" | "owned" | (string & {});
export type ComputePodResidency = "us_only" | "eu_gdpr" | "br_lgpd" | "apac" | "global" | (string & {});
export type ComputeAvailabilityState =
  | "available"
  | "unavailable"
  | "unavailable_price_spike"
  | "unavailable_low_idle"
  | "unavailable_stale_telemetry"
  | "quota_limited"
  | "stale"
  | "unknown"
  | (string & {});

export interface ComputePodPortSpec {
  containerPort?: number;
  port?: number;
  protocol?: "http" | "https" | "tcp" | (string & {});
  exposeTunnel?: boolean;
  requireAuth?: boolean;
  auth?: "org" | "public" | (string & {});
  allowedCidrs?: string[];
  [key: string]: unknown;
}

export interface ComputePodVolumeMount {
  volumeId: string;
  mountPath: string;
  readOnly?: boolean;
  [key: string]: unknown;
}

export interface ComputePodSecretRef {
  envName?: string;
  envVar?: string;
  secretName: string;
  secretKey?: string;
  [key: string]: unknown;
}

export interface ComputePodAvailabilityQuery {
  computeKind?: "gpu" | "cpu" | "all" | (string & {});
  capacityType?: "spot" | "on_demand" | "flex_start" | "all" | (string & {});
  cloud?: ComputePodCloud;
  residency?: ComputePodResidency;
  sku?: string;
  skuId?: string;
  availableOnly?: boolean;
  includeQuoteTokens?: boolean;
  placementZone?: string;
  allowSpot?: boolean;
  allowExternalMarketplaceOverflow?: boolean;
}

export interface ComputeAvailabilityOffer {
  offerId: string;
  computeKind?: string;
  capacityType?: ComputePodCapacityType;
  cloud: string;
  region: string;
  residency: string;
  sku?: string;
  skuId?: string;
  availabilityState: ComputeAvailabilityState;
  available?: boolean;
  quotedHourlyRateUsd?: number | null;
  hourlyRateUsd?: number | null;
  currency?: string;
  allowedCounts?: number[];
  minGpus?: number;
  wholeNodeOnly?: boolean;
  estimatedObtainability?: number | null;
  minPreemptionNoticeSeconds?: number | null;
  priceQuoteToken?: string | null;
  quoteExpiresAt?: string | null;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface ComputePodAvailabilityResponse {
  offers?: ComputeAvailabilityOffer[];
  regions?: Array<Record<string, unknown>>;
  accelerators?: Array<Record<string, unknown>>;
  asOf?: string;
  updatedAt?: string;
  quoteTtlSeconds?: number;
  priceHoldHours?: number;
  [key: string]: unknown;
}

export interface ComputePodListQuery {
  status?: ComputePodStatus;
  computeKind?: ComputePodKind;
  capacityType?: ComputePodCapacityType;
  cloud?: ComputePodCloud;
  region?: string;
  limit?: number;
}

export interface CreateComputePodRequest {
  name: string;
  image: string;
  imagePullSecretRef?: string | null;
  imagePullSecrets?: string[];
  computeKind?: ComputePodKind;
  skuId?: string;
  gpuType?: string;
  gpuCount?: number;
  vcpus?: number;
  memoryGib?: number;
  arch?: ComputePodArch;
  diskGib?: number;
  ephemeralDiskGib?: number;
  capacityType?: ComputePodCapacityType;
  billingMode?: ComputePodBillingMode;
  interruptionPolicy?: ComputePodInterruptionPolicy;
  maxHourlyPriceUsd?: number;
  priceQuoteToken?: string;
  allowFallbackToOnDemand?: boolean;
  allowExternalMarketplaceOverflow?: boolean;
  cloud?: ComputePodCloud;
  residency?: ComputePodResidency;
  placementZone?: string;
  region?: string;
  command?: string[] | null;
  args?: string[] | null;
  workingDir?: string | null;
  env?: Record<string, string>;
  secretRefs?: Array<ComputePodSecretRef | string>;
  ports?: ComputePodPortSpec[];
  volumeMounts?: ComputePodVolumeMount[];
  sshEnabled?: boolean;
  sshPort?: number;
  sshPublicKey?: string;
  sshAllowedCidrs?: string[];
  checkpointSyncIntervalSeconds?: number;
  maxRequeues?: number;
  [key: string]: unknown;
}

export interface ComputePodTunnelRecord {
  id: string;
  podId?: string;
  tenantId?: string;
  targetPort: number;
  protocol?: "http" | "https" | "tcp" | (string & {});
  httpsUrl?: string | null;
  tcpEndpoint?: string | null;
  requireAuth?: boolean;
  auth?: "org" | "public" | (string & {});
  allowedCidrs?: string[];
  status?: "active" | "closed" | (string & {});
  createdAt?: string;
  [key: string]: unknown;
}

export interface ComputePodRecord {
  id: string;
  tenantId?: string;
  name: string;
  image: string;
  status: ComputePodStatus;
  computeKind?: ComputePodKind;
  skuId?: string | null;
  gpuType?: string | null;
  gpuCount?: number;
  vcpus?: number;
  memoryGib?: number;
  diskGib?: number;
  ephemeralDiskGib?: number;
  arch?: ComputePodArch | null;
  capacityType?: ComputePodCapacityType;
  billingMode?: ComputePodBillingMode;
  interruptionPolicy?: ComputePodInterruptionPolicy;
  region?: string;
  residency?: string | null;
  placementZone?: string | null;
  cloud?: string | null;
  selectedCloud?: string | null;
  sshEnabled?: boolean;
  sshHost?: string | null;
  sshPort?: number | null;
  sshCommand?: string | null;
  sshAllowedCidrs?: string[];
  lockedHourlyRateUsd?: number | null;
  ports?: ComputePodPortSpec[];
  volumeMounts?: ComputePodVolumeMount[];
  tunnels?: ComputePodTunnelRecord[];
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface ComputePodListResponse {
  pods: ComputePodRecord[];
  [key: string]: unknown;
}

export interface ComputePodExecRequest {
  command: string | string[];
  workdir?: string;
  timeoutSeconds?: number;
  env?: Record<string, string>;
}

export interface ComputePodExecResponse {
  podId?: string;
  command?: string;
  exitCode?: number;
  stdout?: string;
  stderr?: string;
  outputTruncated?: boolean;
  durationMs?: number;
  [key: string]: unknown;
}

export interface ComputePodLogsQuery {
  tailLines?: number;
  sinceSeconds?: number;
  timestamps?: boolean;
  container?: string;
}

export interface ComputePodLogsResponse {
  podId: string;
  container?: string;
  logs: string;
  tailLines?: number;
  truncated?: boolean;
  fetchedAt?: string;
  [key: string]: unknown;
}

export interface ComputePodPortEndpoint {
  containerPort: number;
  protocol: "http" | "https" | "tcp" | "ssh" | (string & {});
  endpointUrl?: string | null;
  host?: string | null;
  externalPort?: number | null;
  requireAuth?: boolean;
  allowedCidrs?: string[];
  status?: "active" | "closed" | "internal" | (string & {});
  [key: string]: unknown;
}

export interface ComputePodPortsResponse {
  podId?: string;
  ports?: ComputePodPortEndpoint[];
  endpoints?: ComputePodPortEndpoint[];
  sshEnabled?: boolean;
  sshHost?: string | null;
  sshPort?: number | null;
  tunnels?: ComputePodTunnelRecord[];
  [key: string]: unknown;
}

export interface ComputePodSshTokenRequest {
  publicKey?: string;
  ttlSeconds?: number;
  username?: string;
  allowedCidrs?: string[];
}

export interface ComputePodSshTokenResponse {
  podId?: string | null;
  sandboxId?: string | null;
  sshHost?: string;
  host?: string;
  sshPort?: number;
  port?: number;
  username?: string;
  certificate?: string;
  token?: string;
  expiresAt?: string;
  sshCommand?: string;
  allowedCidrs?: string[];
  [key: string]: unknown;
}

export type SandboxSshTokenRequest = ComputePodSshTokenRequest;
export type SandboxSshTokenResponse = ComputePodSshTokenResponse;

export interface CreateComputePodTunnelRequest {
  targetPort: number;
  protocol?: "http" | "https" | "tcp" | (string & {});
  requireAuth?: boolean;
  auth?: "org" | "public" | (string & {});
  allowedCidrs?: string[];
}

export interface ComputePodTunnelListResponse {
  tunnels: ComputePodTunnelRecord[];
  [key: string]: unknown;
}

// --- Multi-Cloud Scheduler Quotes & Availability ---

export type PlacementZone = "global" | "us" | "eu" | "br" | "apac" | "regions" | (string & {});
export type PlacementCloud = "any" | "aws" | "gcp" | "owned" | (string & {});
export type RankingObjective =
  | "lowest_cost_to_finish"
  | "lowest_hourly_rate"
  | "fastest_start"
  | (string & {});
export type SchedulerWorkloadKind =
  | "sandboxes"
  | "serverless_training"
  | "serverless_launchpad"
  | "dedicated_training"
  | "serverless_inference"
  | "dedicated_inference"
  | "on_demand_compute"
  | (string & {});

export interface PlacementSelector {
  zone?: PlacementZone;
  regions?: string[];
  zone_pin?: string | null;
  cloud?: PlacementCloud;
}

export interface SchedulerQuoteRequest {
  workload_id?: string;
  workload_kind?: SchedulerWorkloadKind;
  compute_kind?: "gpu" | "cpu";
  sku_id: string;
  units_requested?: number;
  gpus_per_unit?: number;
  vcpus_per_unit?: number;
  local_ssd_gb_per_unit?: number;
  estimated_runtime_hours?: number;
  completion_deadline_hours?: number;
  max_attempts?: number;
  placement?: PlacementSelector;
  objective?: RankingObjective;
  requires_gvisor_gpu?: boolean;
  requires_rdma_fabric?: boolean;
  sovereign_p0b?: boolean;
  allow_spot?: boolean;
  allow_external_marketplace_overflow?: boolean;
  min_preemption_notice_seconds?: number;
  max_hourly_price_usd?: string | null;
  max_rtt_ms?: number | null;
  explain?: boolean;
  [key: string]: unknown;
}

export interface SchedulerQuoteOption {
  rank: number;
  offer_key: string;
  cloud: string;
  region: string;
  canonical_zone_id?: string;
  sku_id: string;
  provider_machine_type?: string;
  purchase_option?: string;
  hourly_rate_usd: string | number;
  expected_total_cost_usd?: string | number;
  cost_per_success_usd?: string | number;
  p_start?: number;
  p_complete_on_time?: number;
  expected_uptime_hours?: number;
  preemption_notice_seconds?: number;
  savings_vs_single_cloud_pct?: number | null;
  [key: string]: unknown;
}

export interface SchedulerCapabilitySummary {
  effectiveScope: string;
  appliedObjective: string;
  availabilityState: ComputeAvailabilityState;
  startConfidence?: "high" | "medium" | "low" | "unknown" | (string & {});
  expectedStartSeconds?: number | null;
  dataResidencyNotice?: string;
  [key: string]: unknown;
}

export interface SchedulerQuoteResponse {
  quote_id?: string;
  placed: boolean;
  placement_zone: string;
  applied_objective: string;
  availability_state?: ComputeAvailabilityState;
  explain_summary?: string;
  issued_at_utc?: string;
  expires_at_utc?: string;
  selected_option?: SchedulerQuoteOption | null;
  alternatives?: SchedulerQuoteOption[];
  unmet_constraints?: string[];
  schedulerCapabilitySummary?: SchedulerCapabilitySummary | null;
  [key: string]: unknown;
}

export interface SchedulerAvailabilityQuery {
  skuId?: string;
  sku_id?: string;
  sku?: string;
  zone?: PlacementZone;
  placementZone?: PlacementZone;
  placement_zone?: PlacementZone;
  regions?: string[] | string;
  cloud?: PlacementCloud;
  objective?: RankingObjective;
  workloadKind?: SchedulerWorkloadKind;
  workload_kind?: SchedulerWorkloadKind;
  unitsRequested?: number;
  units_requested?: number;
  gpusPerUnit?: number;
  gpus_per_unit?: number;
  vcpusPerUnit?: number;
  vcpus_per_unit?: number;
  allowSpot?: boolean;
  allow_spot?: boolean;
  sovereignP0b?: boolean;
  sovereign_p0b?: boolean;
  maxRttMs?: number;
  max_rtt_ms?: number;
  computeKind?: "gpu" | "cpu" | "all" | (string & {});
  capacityType?: "spot" | "on_demand" | "flex_start" | "all" | (string & {});
  residency?: ComputePodResidency;
  availableOnly?: boolean;
  allowExternalMarketplaceOverflow?: boolean;
}

export interface SchedulerAvailabilityResponse extends ComputePodAvailabilityResponse {
  sku_id?: string;
  placement_zone?: string;
  reserves_hardware?: boolean;
  available?: boolean;
  availability_state?: ComputeAvailabilityState;
  schedulerCapabilitySummary?: SchedulerCapabilitySummary | null;
}

// --- Training ---

export interface TrainingJobRecord {
  id: string;
  status?: string;
  kind?: string;
  baseModel?: string;
  datasetId?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface TrainingJobListResponse {
  jobs?: TrainingJobRecord[];
  items?: TrainingJobRecord[];
  [key: string]: unknown;
}

export interface SubmitTrainingJobRequest {
  kind?: string;
  baseModel?: string;
  datasetId?: string;
  hyperparameters?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PauseTrainingJobRequest {
  reason?: string;
}

export interface TrainingEventsResponse {
  events?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface TrainingCheckpointsResponse {
  checkpoints?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface TrainingDatasetRecord {
  id: string;
  name?: string;
  status?: string;
  rowCount?: number;
  createdAt?: string;
  [key: string]: unknown;
}

export interface TrainingDatasetListResponse {
  datasets?: TrainingDatasetRecord[];
  items?: TrainingDatasetRecord[];
  [key: string]: unknown;
}

export interface TrainingPlanRecord {
  id: string;
  status?: string;
  baseModel?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface TrainingPlanListResponse {
  plans?: TrainingPlanRecord[];
  items?: TrainingPlanRecord[];
  [key: string]: unknown;
}

export interface ApproveTrainingPlanRequest {
  notes?: string;
}

// --- Evaluations ---

export interface HostedEvalRunRequest {
  environmentSlug?: string;
  modelId?: string;
  model?: string;
  numSamples?: number;
  [key: string]: unknown;
}

export interface HostedEvalRunRecord {
  id?: string;
  runId?: string;
  status?: string;
  environmentSlug?: string;
  modelId?: string;
  score?: number;
  [key: string]: unknown;
}

export interface HostedEvalListResponse {
  runs?: HostedEvalRunRecord[];
  items?: HostedEvalRunRecord[];
  [key: string]: unknown;
}

export interface NonGenerativeEvalRequest {
  prompt: string;
  candidate: string;
  rubric?: string | Record<string, unknown>;
  evaluator?: string;
  [key: string]: unknown;
}

export interface NonGenerativeEvalResponse {
  score?: number;
  passed?: boolean;
  details?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface EvalLeaderboardQuery {
  environmentSlug?: string;
}

export interface EvalLeaderboardResponse {
  entries?: Array<Record<string, unknown>>;
  leaderboard?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

// --- Traces ---

export interface TraceListQuery {
  source?: string;
  maxReward?: number;
  limit?: number;
}

export interface TraceRecord {
  id: string;
  source?: string;
  reward?: number | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface TraceListResponse {
  traces?: TraceRecord[];
  items?: TraceRecord[];
  [key: string]: unknown;
}

export interface IngestTraceRequest {
  source?: string;
  messages?: Array<Record<string, unknown>>;
  reward?: number;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PromoteTraceRequest {
  datasetId?: string;
  tasksetId?: string;
  split?: string;
  [key: string]: unknown;
}

export interface PromoteTraceResponse {
  status?: string;
  traceId?: string;
  [key: string]: unknown;
}

// --- Volumes ---

export interface VolumeListQuery {
  limit?: number;
  after?: string;
}

export interface VolumeRecord {
  id: string;
  name?: string;
  region?: string;
  sizeGb?: number;
  storageClass?: string;
  status?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface VolumeListResponse extends PaginationMeta {
  volumes: VolumeRecord[];
  [key: string]: unknown;
}

export interface CreateVolumeRequest {
  name: string;
  region?: string;
  sizeGb?: number;
  storageClass?: string;
  [key: string]: unknown;
}

export interface VolumeDeleteResponse {
  status: string;
  volumeId?: string;
  [key: string]: unknown;
}

// --- Templates ---

export interface TemplateRecord {
  id: string;
  slug?: string;
  name?: string;
  version?: string;
  description?: string;
  [key: string]: unknown;
}

export interface TemplateListResponse {
  templates?: TemplateRecord[];
  items?: TemplateRecord[];
  [key: string]: unknown;
}

export interface TemplateGetQuery {
  version?: string;
}

export type TemplateDryRunRequest = Record<string, unknown>;

export interface TemplateDryRunResponse {
  valid?: boolean;
  warnings?: string[];
  errors?: string[];
  [key: string]: unknown;
}

// --- Hosted Apps ---

export interface HostedAppRecord {
  slug: string;
  id?: string;
  name?: string;
  status?: string;
  [key: string]: unknown;
}

export interface HostedAppListResponse {
  apps?: HostedAppRecord[];
  items?: HostedAppRecord[];
  [key: string]: unknown;
}

export interface HostedAppApprovalRecord {
  id: string;
  status?: string;
  requestedAction?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface HostedAppApprovalsResponse {
  approvals?: HostedAppApprovalRecord[];
  items?: HostedAppApprovalRecord[];
  [key: string]: unknown;
}

export interface HostedAppApprovalDecisionRequest {
  decision: "approve" | "reject" | (string & {});
  note?: string;
  notes?: string;
}

export interface HostedAppApprovalDecisionResponse {
  id?: string;
  status?: string;
  decision?: string;
  [key: string]: unknown;
}

// --- On-Demand Compute ---

export interface ComputeSkuQuery {
  availableOnly?: boolean;
}

export interface ComputeSkuRecord {
  skuId?: string;
  id?: string;
  acceleratorType?: string;
  gpuCount?: number;
  hourlyRateUsd?: number;
  available?: boolean;
  [key: string]: unknown;
}

export interface ComputeSkuListResponse {
  skus: ComputeSkuRecord[];
  [key: string]: unknown;
}

export interface ComputeAllocationRecord {
  id: string;
  skuId?: string;
  status?: string;
  gpuCount?: number;
  region?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface ComputeAllocationListResponse {
  allocations: ComputeAllocationRecord[];
  [key: string]: unknown;
}

export interface ComputeLaunchRequest {
  skuId: string;
  gpuCount?: number;
  region?: string;
  image?: string;
  name?: string;
  [key: string]: unknown;
}

export interface ComputeExecRequest {
  command: string;
  nodeIndex?: number;
  timeoutSeconds?: number;
}

export interface ComputeExecResponse {
  exitCode?: number;
  stdout?: string;
  stderr?: string;
  [key: string]: unknown;
}

export interface ComputeTerminateResponse {
  id?: string;
  status?: string;
  terminated?: boolean;
  [key: string]: unknown;
}

// --- Webhooks ---

export interface WebhookStatusResponse {
  status?: string;
  configured?: boolean;
  url?: string | null;
  [key: string]: unknown;
}

export interface WebhookRegisterResponse {
  status: string;
  url: string;
  [key: string]: unknown;
}

export interface WebhookTestResponse {
  status?: string;
  httpStatus?: number;
  delivered?: boolean;
  [key: string]: unknown;
}

// --- Audit ---

export type AuditExportFormat = "csv" | "jsonl";

export interface AuditExportQuery {
  format?: AuditExportFormat;
}

// --- Policy ---

export type PolicyDomain = "governance" | "routing";

export type PolicyDocument = Record<string, unknown>;

export interface PolicyFieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

export interface PolicyDiffResult {
  policy: PolicyDomain;
  hasChanges: boolean;
  addedFields: string[];
  removedFields: string[];
  changedFields: PolicyFieldChange[];
  current: PolicyDocument;
  proposed: PolicyDocument;
}

// --- Health ---

export interface EndpointHealthStatus {
  ok: boolean;
  url: string;
  statusCode: number | null;
  latencyMs: number;
  data?: Record<string, unknown>;
  error?: string;
}

export interface HealthCheckResult {
  ok: boolean;
  api: EndpointHealthStatus;
  grid: EndpointHealthStatus;
  auth: EndpointHealthStatus;
}

export interface PublicStatusResponse {
  status: string;
  components?: Array<{
    id?: string;
    name?: string;
    status: string;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export interface RequestOptions {
  signal?: AbortSignal;
  idempotencyKey?: string;
  ifMatch?: string;
  headers?: Record<string, string>;
  actForOrg?: string;
  actionRequestId?: string;
}

export type ClusterAccessLevel = "view" | "operate" | "maintain";
export type ClusterAccessScopeKind = "namespaces" | "cluster";
export type ClusterPrincipalType = "user" | "service_account";
export type DisruptiveMaintainAction =
  | "checkpoint_drain"
  | "reboot"
  | "replacement"
  | "restoration"
  | "upgrade"
  | "maintenance";
export type ClusterActionRequestStatus = "PENDING" | "APPROVED" | "REFUSED" | "CONSUMED" | "EXPIRED";

export interface SharedClusterSummary {
  clusterId: string;
  clusterName: string;
  status: string;
  health?: string;
  region: string;
  ownerOrgId: string;
  ownerOrgName?: string;
  approvalId: string;
  accessLevel: ClusterAccessLevel;
  scopeKind: ClusterAccessScopeKind;
  allowedNamespaces: string[];
  allowServiceAccounts?: boolean;
  expiresAt: string;
  assignedToCaller: boolean;
  memberCount: number;
  [key: string]: unknown;
}

export interface SharedClustersResponse {
  clusters: SharedClusterSummary[];
  count: number;
}

export interface ClusterConnectionInfo {
  clusterId: string;
  clusterName: string;
  ownerOrgId: string;
  actingOrgId: string;
  accessRole: string;
  authMode: string;
  staticCredentialsIncluded: boolean;
  issuerUrl: string;
  audience: string;
  endpoint: string;
  contextName: string;
  connectCommand: string;
  accessLevel: string;
  scopeKind: string;
  allowedNamespaces: string[];
  expiresAt: string | null;
  kubeconfigYaml: string;
  [key: string]: unknown;
}

export interface ClusterActionAuthorityEntry {
  method: string;
  path: string;
  authority: "owner_only" | "approved_company" | "forward_only";
  minApprovalLevel: ClusterAccessLevel | null;
  oikosAction: string;
  requiresOwnerAgreement: boolean;
  serviceAccountAllowed: boolean;
  redactOwnerPricing: boolean;
}

export interface ClusterActionAuthorityResponse {
  schemaVersion: number;
  actions: ClusterActionAuthorityEntry[];
  count: number;
}

export interface ClusterActionRequest {
  requestId: string;
  clusterId: string;
  ownerOrgId: string;
  requestingOrgId: string;
  requestingUserId: string;
  approvalId: string;
  action: DisruptiveMaintainAction;
  operationId: string;
  machineIds: string[];
  summary: string;
  reason: string;
  requestedWindowStart: string;
  requestedWindowEnd: string;
  status: ClusterActionRequestStatus;
  decidedByUserId: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  consumedAt: string | null;
  consumedByOperation: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface CreateClusterActionRequestBody {
  ownerOrgId?: string;
  action: DisruptiveMaintainAction;
  summary: string;
  reason: string;
  machineIds?: string[];
  operationId?: string;
  requestedWindowStart?: string;
  requestedWindowEnd?: string;
  expiresAt?: string;
}

export interface DecideClusterActionRequestBody {
  decision: "approve" | "refuse";
  decisionNote?: string;
}

export interface ClusterMaintenanceWindow {
  windowId: string;
  clusterId: string;
  ownerOrgId: string;
  approvedOrgId: string;
  allowedActions: DisruptiveMaintainAction[];
  allowedMachineIds: string[];
  startsAt: string;
  endsAt: string;
  status: "ACTIVE" | "REVOKED" | "EXPIRED";
  reason: string;
  createdByUserId: string;
  revokedByUserId: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface CreateClusterMaintenanceWindowBody {
  approvedOrgId: string;
  allowedActions: DisruptiveMaintainAction[];
  allowedMachineIds?: string[];
  startsAt: string;
  endsAt: string;
  reason?: string;
}

export interface GrantClusterCompanyApprovalBody {
  approvedOrgId: string;
  accessLevel: ClusterAccessLevel;
  scopeKind: ClusterAccessScopeKind;
  allowedNamespaces?: string[];
  expiresAt: string;
  shellDataAccessAcknowledged?: boolean;
  allowServiceAccounts?: boolean;
}

export interface AssignClusterApprovalMemberBody {
  userId?: string;
  userEmail?: string;
  displayName?: string;
  principalType?: ClusterPrincipalType;
}
