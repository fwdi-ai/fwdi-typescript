import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CONTRACT_SHA256,
  CONTRACT_VERSION,
  ForwardApiError,
  ForwardClient,
  ForwardHttpTransport,
  OPERATION_CATALOG,
  redactSecrets,
} from "../src/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const suitePath = resolve(__dirname, "fixtures/conformance_v1_suite.json");
const suite = JSON.parse(readFileSync(suitePath, "utf-8")) as {
  vectors: Array<{
    id: string;
    category: string;
    request?: {
      method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
      path: string;
      idempotent?: boolean;
      body?: unknown;
      headers?: Record<string, string>;
      query?: Record<string, number>;
      lifecycle?: { terminalStates?: string[]; awaitingHumanStates?: string[] };
    };
    responses?: Array<{ status: number; headers?: Record<string, string>; body: unknown }>;
    inputs?: string[];
    sseChunks?: string[];
    binaryPayloadBase64?: string;
    contentType?: string;
    expected: Record<string, unknown>;
  }>;
};

describe("Shared Conformance Suite (v1) & Generated SDK Parity", () => {
  it("loads at least 20 conformance vectors and exposes full 596-operation contract catalog", () => {
    expect(suite.vectors.length).toBeGreaterThanOrEqual(20);
    expect(CONTRACT_VERSION.length).toBeGreaterThan(0);
    expect(CONTRACT_SHA256).toBe("a220a65b3b25aeded602747a3b01dd335908fa3b6f681845b4177c2b4965037a");
    expect(OPERATION_CATALOG.length).toBe(596);
    const client = new ForwardClient({ apiKey: "fwk_test_key" });
    expect(typeof client.ops.clusters.listClusters).toBe("function");
    expect(typeof client.pods.list).toBe("function");
    expect(typeof client.secops.querySecopsLakeEvents).toBe("function");
    expect(typeof client.marketplace.createGrant).toBe("function");
    expect(typeof client.marketplace.listElasticYieldScheduledWindows).toBe("function");
    expect(typeof client.marketplace.createElasticYieldScheduledWindow).toBe("function");
    expect(typeof client.marketplace.cancelElasticYieldScheduledWindow).toBe("function");
    expect(typeof client.marketplace.triggerElasticYieldClusterKillSwitch).toBe("function");
    expect(typeof client.elasticYield.windows.list).toBe("function");
    expect(typeof client.elasticYield.windows.create).toBe("function");
    expect(typeof client.elasticYield.windows.cancel).toBe("function");
    expect(typeof client.elasticYield.killSwitch).toBe("function");
  });

  for (const vec of suite.vectors) {
    it(`vector: ${vec.id}`, async () => {
      if (vec.category === "security") {
        const forbidden = (vec.expected.mustNotContainSubstrings as string[]) ?? [];
        for (const raw of vec.inputs ?? []) {
          const redacted = redactSecrets(raw);
          for (const sub of forbidden) {
            expect(redacted).not.toContain(sub);
          }
        }
        return;
      }

      if (vec.category === "streaming") {
        const chunks = vec.sseChunks ?? [];
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const enc = new TextEncoder();
            for (const c of chunks) controller.enqueue(enc.encode(c));
            controller.close();
          },
        });
        const transport = new ForwardHttpTransport({
          baseUrl: "https://api.fwdi.ai",
          audience: "https://api.fwdi.ai",
          fetch: async () => new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } }),
        });
        const received: Array<{ choices?: Array<{ delta?: { content?: string } }> }> = [];
        for await (const ev of transport.streamSSE<{ choices?: Array<{ delta?: { content?: string } }> }>({
          method: vec.request!.method,
          path: vec.request!.path,
          body: vec.request!.body,
        })) {
          received.push(ev);
        }
        const text = received.map((c) => c.choices?.[0]?.delta?.content ?? "").join("");
        expect(received.length).toBe(vec.expected.chunkCount);
        expect(text).toBe(vec.expected.concatenatedText);
        return;
      }

      if (vec.category === "download") {
        const rawBytes = Uint8Array.from(Buffer.from(vec.binaryPayloadBase64 ?? "", "base64"));
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(rawBytes.slice(0, 7));
            controller.enqueue(rawBytes.slice(7));
            controller.close();
          },
        });
        const transport = new ForwardHttpTransport({
          baseUrl: "https://api.fwdi.ai",
          audience: "https://api.fwdi.ai",
          fetch: async () =>
            new Response(stream, {
              status: 200,
              headers: {
                "content-type": vec.contentType ?? "application/octet-stream",
                "content-length": String(rawBytes.byteLength),
              },
            }),
        });
        const dl = await transport.downloadStream({ method: vec.request!.method, path: vec.request!.path });
        const reader = dl.stream.getReader();
        const parts: Uint8Array[] = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
        }
        const combined = Buffer.concat(parts);
        expect(combined.byteLength).toBe(vec.expected.byteLength);
        expect(createHash("sha256").update(combined).digest("hex")).toBe(vec.expected.sha256);
        return;
      }

      const responses = vec.responses ?? [];
      const reqSpec = vec.request!;
      const seenHeaders: Array<Headers> = [];
      const sleeps: number[] = [];
      let callCount = 0;

      const mockFetch = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        seenHeaders.push(new Headers(init?.headers));
        const spec = responses[Math.min(callCount, responses.length - 1)]!;
        callCount += 1;
        return new Response(JSON.stringify(spec.body), {
          status: spec.status,
          headers: { "content-type": "application/json", ...(spec.headers ?? {}) },
        });
      };

      const transport = new ForwardHttpTransport({
        baseUrl: "https://bff.fwdi.ai",
        audience: "https://bff.fwdi.ai",
        fetch: mockFetch,
        sleep: async (ms) => {
          sleeps.push(ms);
        },
      });

      if (vec.category === "pagination") {
        const collected: string[] = [];
        let pages = 0;
        for await (const { items, page } of transport.paginateCursor<{ id: string }>(reqSpec.path, "deployments", {
          limit: reqSpec.query?.limit ?? 2,
        })) {
          pages = page;
          for (const item of items) collected.push(item.id);
        }
        expect(collected).toEqual(vec.expected.collectedIds);
        expect(pages).toBe(vec.expected.pagesFetched);
        return;
      }

      if (vec.category === "lifecycle") {
        const { resource, polls, awaitingHuman } = await transport.waitForLifecycle<{ id: string; status: string }>(
          reqSpec.path,
          reqSpec.lifecycle,
        );
        expect(resource.status).toBe(vec.expected.terminalStatus);
        expect(polls).toBe(vec.expected.polls);
        if (vec.expected.awaitingHuman !== undefined) {
          expect(awaitingHuman).toBe(vec.expected.awaitingHuman);
        }
        return;
      }

      if (vec.expected.succeeded || vec.expected.parsedWithoutError) {
        const { data } = await transport.requestJson<{ id: string; status: string }>({
          method: reqSpec.method,
          path: reqSpec.path,
          body: reqSpec.body,
          headers: reqSpec.headers,
          idempotent: reqSpec.idempotent,
        });
        if (typeof vec.expected.attempts === "number") {
          expect(callCount).toBe(vec.expected.attempts);
        }
        if (vec.expected.identicalIdempotencyKeyAcrossAttempts) {
          const keys = seenHeaders.map((h) => h.get("idempotency-key"));
          expect(keys.every((k) => Boolean(k))).toBe(true);
          expect(new Set(keys).size).toBe(1);
        }
        if (vec.expected.requiresContentLengthZero) {
          expect(seenHeaders[0]?.get("content-length")).toBe("0");
        }
        if (typeof vec.expected.honoredRetryAfterMinSeconds === "number") {
          expect(sleeps[0]).toBeGreaterThanOrEqual((vec.expected.honoredRetryAfterMinSeconds as number) * 1000);
        }
        if (vec.expected.resultId) expect(data.id).toBe(vec.expected.resultId);
        if (vec.expected.resultStatus) expect(data.status).toBe(vec.expected.resultStatus);
        return;
      }

      let caught: unknown;
      try {
        await transport.requestJson({
          method: reqSpec.method,
          path: reqSpec.path,
          body: reqSpec.body,
          headers: reqSpec.headers,
          idempotent: reqSpec.idempotent,
        });
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ForwardApiError);
      const apiErr = caught as ForwardApiError;
      expect(apiErr.code).toBe(vec.expected.errorCode);
      expect(apiErr.cliExitCode).toBe(vec.expected.cliExitCode);
      expect(apiErr.retryable).toBe(vec.expected.retryable);
      expect(callCount).toBe(vec.expected.attempts);
      if (vec.expected.missingScope) expect(apiErr.missingScope).toBe(vec.expected.missingScope);
      if (vec.expected.requestId) expect(apiErr.requestId).toBe(vec.expected.requestId);
    });
  }
});
