# `@fwdi/sdk` — Forward Intelligence TypeScript SDK

Official zero-runtime-dependency TypeScript SDK for **Forward Intelligence** (`https://api.fwdi.ai`, `https://bff.fwdi.ai`, and `https://auth.fwdi.ai`). Runs natively on Node 20+, Bun, Deno, Cloudflare Workers, and browsers.

Version **0.2.0** targets the **v1** API and conformance contract `1.0.0-alpha.1`. During 0.x, minor releases may change method signatures, result types and preview operations. Pin the version in automated workflows.

## Install

```bash
npm install --save-exact @fwdi/sdk@0.2.0
```

## Quick Start (Scoped Service Account)

Set `FWDI_CLIENT_ID` and `FWDI_CLIENT_SECRET` in a server-side process. Grant only `deployments:read` and `models:read` for this example. Keep service credentials out of browser bundles. Run the following as an ES module.

```ts
import { ForwardClient } from "@fwdi/sdk";

const client = new ForwardClient({
  clientId: process.env.FWDI_CLIENT_ID,
  clientSecret: process.env.FWDI_CLIENT_SECRET,
});
const page = await client.deployments.list({ limit: 1 });
const models = await client.inference.models.list();
console.log(page.deployments.length, models.data.length);
```

## Keyless GitHub Actions OIDC

Grant the job `id-token: write`, configure a GitHub federation rule for the repository and workflow, and supply only the service account ID in `FWDI_CLIENT_ID`. Leave `FWDI_CLIENT_SECRET` unset.

```ts
import { ForwardClient } from "@fwdi/sdk";

const client = new ForwardClient({
  clientId: process.env.FWDI_CLIENT_ID,
  oidcProvider: "github_actions",
});
const models = await client.inference.models.list();
console.log(models.data.length);
```

## Platform Operations & New Namespaces

`ForwardClient` provides audience-separated access across inference (`api.fwdi.ai`), control plane (`bff.fwdi.ai`), and identity (`auth.fwdi.ai`):

```ts
import { ForwardClient } from "@fwdi/sdk";

const client = new ForwardClient({
  clientId: process.env.FWDI_CLIENT_ID,
  oidcProvider: "github_actions",
});
const [health, usage, clusters, sandboxes, trainingJobs, evals] = await Promise.all([
  client.health.check(),
  client.usage.summary(),
  client.clusters.list(),
  client.sandboxes.list(),
  client.training.list(),
  client.evals.list(),
]);
console.log(health.ok, usage.totalAcu ?? 0, clusters.clusters.length, sandboxes.sandboxes.length,
  (trainingJobs.jobs ?? []).length, (evals.runs ?? []).length);
```

### Namespaces

| Namespace | Host | Key Operations |
| --- | --- | --- |
| `inference` | `api.fwdi.ai` | `models.list`, `chat.completions.create`, `chat.completions.stream` |
| `agents` | `api.fwdi.ai` / `bff.fwdi.ai` | `catalog`, `estimate`, `delegate`, `listRuns`, `getRun`, `getRunByIdempotencyKey`, `getReceipt`, `resume`, `cancel`, `wait` |
| `deployments` | `bff.fwdi.ai` | `list`, `iterate`, `get`, `create`, `update`, `delete`, `reconcile`, `wait` |
| `batches` | `bff.fwdi.ai` | `list`, `iterate`, `get`, `create`, `cancel`, `wait` |
| `files` | `bff.fwdi.ai` | `list`, `get`, `upload`, `download`, `delete` |
| `usage` | `bff.fwdi.ai` | `summary`, `alerts`, `quota`, `check`, `exportCsv` |
| `keys` | `bff.fwdi.ai` | `list`, `create`, `rotate`, `revoke` |
| `clusters` | `bff.fwdi.ai` | `list`, `get`, `kubeconfig`, `addons`, `health`, `events`, `sla`, `auditLogs`, `maintenance`, `hardwareFaults` |
| `sandboxes` | `bff.fwdi.ai` | `list`, `create`, `get`, `exec`, `snapshot`, `fork`, `delete` |
| `training` | `bff.fwdi.ai` | `list`, `get`, `submit`, `pause`, `resume`, `cancel`, `events`, `checkpoints`, `datasets.{list,get}`, `plans.{list,get,approve,submit}` |
| `evals` | `bff.fwdi.ai` | `list`, `run`, `score`, `leaderboard` |
| `traces` | `bff.fwdi.ai` | `list`, `ingest`, `promote` |
| `volumes` | `bff.fwdi.ai` | `list`, `create`, `delete` |
| `templates` | `bff.fwdi.ai` | `list`, `get`, `dryRun` |
| `apps` | `bff.fwdi.ai` | `list`, `get`, `approvals`, `decide` |
| `compute` | `bff.fwdi.ai` | `skus`, `list`, `launch`, `exec`, `terminate` |
| `webhooks` | `bff.fwdi.ai` | `status`, `set`, `test` |
| `audit` | `bff.fwdi.ai` | `export` |
| `policy` | `bff.fwdi.ai` | `get`, `diff`, `set` |
| `serviceAccounts` | `auth.fwdi.ai` | `list`, `get`, `create`, `update`, `disable`, `enable`, `delete`, `listCredentials`, `createCredential`, `revokeCredential`, `listFederationRules`, `addFederationRule`, `deleteFederationRule` |
| `health` | all hosts | `check`, `publicStatus` |

## Errors and limits

Use `client.deployments.iterate()` and `client.batches.iterate()` to read all pages. Handle `ForwardApiError` using `statusCode`, `code` and `requestId`. Check credentials after a 401 and the required scope after a 403. For a 429, respect `retryAfterSeconds` before scheduling more work. Avoid logging request bodies and credentials.

## Features

- Dual ESM + CJS builds with strict `.d.ts` definitions
- Audience-separated OAuth 2.1 `client_credentials` & RFC 8693 keyless OIDC token exchange
- Canonical `ForwardApiError` parsing (`code`, `requestId`, `missingScope`, `retryable`, `retryAfterSeconds`)
- Automatic `Retry-After` honoring and identical `Idempotency-Key` preservation across retries
- `ETag` / `If-Match` optimistic concurrency and `AsyncIterable` opaque cursor pagination
- Native Web Streams SSE streaming and `AbortSignal` support
- 100% conformance with `fwdi-ai/fwdi-openapi` `conformance/v1/suite.json`
