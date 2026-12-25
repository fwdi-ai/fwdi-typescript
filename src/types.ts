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
