import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ForwardApiError, ForwardHttpTransport, redactSecrets } from "../src/index.js";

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
    };
    responses?: Array<{ status: number; headers?: Record<string, string>; body: unknown }>;
    inputs?: string[];
    expected: Record<string, unknown>;
  }>;
};

describe("Phase B Shared Conformance Suite (v1)", () => {
  it("loads at least 12 conformance vectors", () => {
    expect(suite.vectors.length).toBeGreaterThanOrEqual(12);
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
        const { resource, polls } = await transport.waitForLifecycle<{ id: string; status: string }>(reqSpec.path);
        expect(resource.status).toBe(vec.expected.terminalStatus);
        expect(polls).toBe(vec.expected.polls);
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
