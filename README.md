# `@fwdi/sdk` — Forward Intelligence TypeScript SDK

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-fwdi.ai%2Fdocs-0C6DFF.svg)](https://fwdi.ai/docs)

Official zero-runtime-dependency TypeScript SDK for **Forward Intelligence** (`api.fwdi.ai`, `bff.fwdi.ai`, and `auth.fwdi.ai`). Operate Agent Factory, Model Factory, Inference, and Compute natively on Node 20+, Bun, Deno, Cloudflare Workers, and browsers.

## Install

```bash
npm install --save-exact @fwdi/sdk@0.2.0
```

## 60-Second Quickstart

### Scoped Service Account

Set `FWDI_CLIENT_ID` and `FWDI_CLIENT_SECRET` on a server-side runtime (never in browser bundles):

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

### Keyless GitHub Actions OIDC

```ts
import { ForwardClient } from "@fwdi/sdk";

const client = new ForwardClient({
  clientId: process.env.FWDI_CLIENT_ID,
  oidcProvider: "github_actions",
});
const models = await client.inference.models.list();
console.log(models.data.length);
```

### Multi-Pillar Control Plane (`api.fwdi.ai`, `bff.fwdi.ai` & `auth.fwdi.ai`)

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
console.log(
  health.ok,
  usage.totalAcu ?? 0,
  clusters.clusters.length,
  sandboxes.sandboxes.length,
  (trainingJobs.jobs ?? []).length,
  (evals.runs ?? []).length,
);
```

## Documentation

| Resource | Link |
| :--- | :--- |
| **Quickstart & Platform Guides** | [fwdi.ai/docs/guides/quickstart](https://fwdi.ai/docs/guides/quickstart) |
| **TypeScript SDK Reference (21 namespaces)** | [fwdi.ai/docs/sdk/typescript/overview](https://fwdi.ai/docs/sdk/typescript/overview) |
| **CLI Reference (`fwdi` / `forward`)** | [fwdi.ai/docs/cli/overview](https://fwdi.ai/docs/cli/overview) |
| **Interactive API Reference (OpenAPI 3.1)** | [fwdi.ai/docs/api-reference/overview](https://fwdi.ai/docs/api-reference/overview) |
| **Coding Agent Skill & Docs MCP** | [fwdi.ai/skill.md](https://fwdi.ai/skill.md) · `https://fwdi.ai/docs/mcp` |

## Verify Locally

```bash
npm run verify
```

## License

Apache License 2.0. See [LICENSE](LICENSE).
