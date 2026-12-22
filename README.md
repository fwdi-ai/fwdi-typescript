# `@fwdi/sdk` — Forward Intelligence TypeScript SDK

Official zero-runtime-dependency TypeScript SDK for **Forward Intelligence** (`https://api.fwdi.ai` & `https://bff.fwdi.ai`). Runs natively on Node 20+, Bun, Deno, Cloudflare Workers, and browsers.

## Install

```bash
npm install @fwdi/sdk
```

## Quick Start (Scoped Service Account)

```ts
import { ForwardClient } from "@fwdi/sdk";

const client = new ForwardClient({
  clientId: process.env.FWDI_CLIENT_ID,
  clientSecret: process.env.FWDI_CLIENT_SECRET,
});

// Control plane (bff.fwdi.ai) — automatically mints an audience-scoped JWT
for await (const dep of client.deployments.iterate({ labels: { env: "prod" } })) {
  console.log(dep.id, dep.status);
}

// Inference data plane (api.fwdi.ai) — automatically mints a separate audience-scoped JWT
for await (const chunk of client.inference.chat.completions.stream({
  model: "open/qwen3.8-flash",
  messages: [{ role: "user", content: "Summarize this contract clause." }],
})) {
  process.stdout.write(String(chunk.choices?.[0]?.delta?.content ?? ""));
}
```

## Keyless GitHub Actions OIDC

```ts
const client = new ForwardClient({
  clientId: process.env.FWDI_CLIENT_ID,
  oidcProvider: "github_actions",
});
```

## Features

- Dual ESM + CJS builds with strict `.d.ts` definitions
- Audience-separated OAuth 2.1 `client_credentials` & RFC 8693 keyless OIDC token exchange
- Canonical `ForwardApiError` parsing (`code`, `requestId`, `missingScope`, `retryable`, `retryAfterSeconds`)
- Automatic `Retry-After` honoring and identical `Idempotency-Key` preservation across retries
- `ETag` / `If-Match` optimistic concurrency and `AsyncIterable` opaque cursor pagination
- Native Web Streams SSE streaming and `AbortSignal` support
- 100% conformance with `fwdi-ai/fwdi-openapi` `conformance/v1/suite.json`
