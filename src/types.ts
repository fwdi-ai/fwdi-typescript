/**
 * Public API v1 types for Forward Intelligence (`api.fwdi.ai` & `bff.fwdi.ai`).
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

export interface BatchJobRecord {
  id: string;
  status: string;
  modelId?: string;
  inputUri?: string;
  outputUri?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface BatchJobListResponse extends PaginationMeta {
  jobs?: BatchJobRecord[];
  data?: BatchJobRecord[];
}

export interface AgentDelegateRequest {
  agent_id?: string;
  goal: string;
  tools?: string[];
  grounding?: string;
  latency_class?: string;
  budget?: { max_acu?: number };
  context?: Record<string, unknown>;
}

export interface AgentRunRecord {
  run_id?: string;
  id?: string;
  status: string;
  [key: string]: unknown;
}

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
}

export interface RequestOptions {
  signal?: AbortSignal;
  idempotencyKey?: string;
  ifMatch?: string;
  headers?: Record<string, string>;
}
