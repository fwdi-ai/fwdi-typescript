# `@fwdi/sdk` — Forward Intelligence TypeScript SDK

Official zero-runtime-dependency TypeScript SDK for **Forward Intelligence** (`https://api.fwdi.ai` & `https://bff.fwdi.ai`). Runs natively on Node 20+, Bun, Deno, Cloudflare Workers, and browsers.

Version **0.1.0** targets the **v1** API and conformance contract `1.0.0-alpha.1`. During 0.x, minor releases may change method signatures, result types and preview operations. Pin the version in automated workflows.

## Install

```bash
npm install --save-exact @fwdi/sdk@0.1.0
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

## Errors and limits

Use `client.deployments.iterate()` to read all pages. Handle `ForwardApiError` using `statusCode`, `code` and `requestId`. Check credentials after a 401 and the required scope after a 403. For a 429, respect `retryAfterSeconds` before scheduling more work. Avoid logging request bodies and credentials.

## Features

- Dual ESM + CJS builds with strict `.d.ts` definitions
- Audience-separated OAuth 2.1 `client_credentials` & RFC 8693 keyless OIDC token exchange
- Canonical `ForwardApiError` parsing (`code`, `requestId`, `missingScope`, `retryable`, `retryAfterSeconds`)
- Automatic `Retry-After` honoring and identical `Idempotency-Key` preservation across retries
- `ETag` / `If-Match` optimistic concurrency and `AsyncIterable` opaque cursor pagination
- Native Web Streams SSE streaming and `AbortSignal` support
- 100% conformance with `fwdi-ai/fwdi-openapi` `conformance/v1/suite.json`
