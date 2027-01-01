import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ForwardClient } from "../src/client.js";
import { ForwardApiError } from "../src/errors.js";
import { EXECUTION_REGION_HEADER, RESIDENCY_MODE_HEADER } from "../src/transport.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("Live-TEST cross-SDK parity gate and nightly workflow", () => {
  it("exercises all 19 read-only TEST routes via GET and parses X-Fwdi-Execution-Region headers", async () => {
    const requests: Array<{ method: string; url: string; authHeader: string | null }> = [];
    const tokenResources: string[] = [];

    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(input));
      const method = (init?.method ?? "GET").toUpperCase();
      const headers = new Headers(init?.headers);
      requests.push({ method, url: `${url.origin}${url.pathname}${url.search}`, authHeader: headers.get("authorization") });

      if (url.origin === "https://auth.test.fwdi.ai" && url.pathname === "/v1/oauth/token") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { resource?: string; grant_type?: string };
        expect(body.grant_type).toBe("urn:ietf:params:oauth:grant-type:token-exchange");
        tokenResources.push(String(body.resource));
        return Response.json({ access_token: `tok-${body.resource}`, expires_in: 900 });
      }

      const jsonWithRegion = (payload: unknown) =>
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            [EXECUTION_REGION_HEADER]: "us-central1",
            [RESIDENCY_MODE_HEADER]: "flexible",
          },
        });

      if (url.pathname === "/health") {
        expect(headers.get("authorization")).toBeNull();
        return Response.json({ status: "ok" });
      }
      if (url.origin === "https://api.test.fwdi.ai" && url.pathname === "/v1/models") {
        return jsonWithRegion({ object: "list", data: [{ id: "model-1" }] });
      }
      if (url.origin === "https://bff.test.fwdi.ai") {
        const routes: Record<string, unknown> = {
          "/v1/status/public": { status: "operational", components: [{ id: "grid_api", status: "operational" }] },
          "/v1/deployments": { deployments: [] },
          "/v1/clusters/on-demand/skus": { skus: [] },
          "/v1/catalog/clusters": { catalog: [], regions: [] },
          "/v1/exchange/listings": { listings: [] },
          "/v1/sandboxes/capabilities": { runtimeEnabled: true },
          "/v1/templates": { templates: [] },
          "/v1/clusters": { clusters: [] },
          "/v1/clusters/storage-availability": { regionalCells: [] },
          "/v1/volumes": { volumes: [] },
          "/v1/environments": { environments: [{ slug: "forward/enterprise-bench" }] },
          "/v1/training/jobs": { jobs: [] },
          "/v1/training/artifacts": { artifacts: [] },
          "/v1/evaluations/hosted": { runs: [] },
          "/v1/traces": { traces: [] },
          "/v1/agents/architect/workspace": { plans: [], apps: [] },
          "/v1/agents/reimaginer/workspace": { engagements: [] },
        };
        if (url.pathname === "/v1/deployments" || url.pathname === "/v1/traces") {
          expect(url.searchParams.get("limit")).toBe("1");
        }
        if (Object.prototype.hasOwnProperty.call(routes, url.pathname)) {
          return jsonWithRegion(routes[url.pathname]);
        }
      }
      throw new Error(`Unexpected request: ${method} ${url.toString()}`);
    };

    const publicClient = new ForwardClient({
      authUrl: "https://auth.test.fwdi.ai",
      baseUrl: "https://api.test.fwdi.ai",
      gridBaseUrl: "https://bff.test.fwdi.ai",
      maxAttempts: 1,
      fetch: mockFetch,
    });

    const client = new ForwardClient({
      clientId: "svc_test_parity",
      authUrl: "https://auth.test.fwdi.ai",
      baseUrl: "https://api.test.fwdi.ai",
      gridBaseUrl: "https://bff.test.fwdi.ai",
      subjectToken: "fixture-oidc-jwt",
      maxAttempts: 1,
      fetch: mockFetch,
    });

    const health = await publicClient.health.check();
    expect(health.ok).toBe(true);
    expect((await client.health.publicStatus()).components).toBeInstanceOf(Array);
    expect((await client.inference.models.list()).data).toBeInstanceOf(Array);
    expect(client.apiTransport.lastResidencyHeaders).toEqual({
      executionRegion: "us-central1",
      residencyMode: "flexible",
    });
    expect((await client.deployments.list({ limit: 1 })).deployments).toBeInstanceOf(Array);
    expect(client.gridTransport.lastResidencyHeaders).toEqual({
      executionRegion: "us-central1",
      residencyMode: "flexible",
    });
    expect((await client.compute.skus()).skus).toBeInstanceOf(Array);
    expect((await client.ops.workspace.getPublicClusterCatalog()).catalog).toBeInstanceOf(Array);
    expect((await client.marketplace.listListings()).listings).toBeInstanceOf(Array);
    expect((await client.sandboxes.capabilities()).runtimeEnabled).toBe(true);
    expect((await client.templates.list()).templates).toBeInstanceOf(Array);
    expect((await client.clusters.list()).clusters).toBeInstanceOf(Array);
    expect((await client.ops.clusters.getClusterStorageAvailability()).regionalCells).toBeInstanceOf(Array);
    expect((await client.volumes.list()).volumes).toBeInstanceOf(Array);
    expect((await client.ops.modelFactory.listEnvironments()).environments).toBeInstanceOf(Array);
    expect((await client.training.list()).jobs).toBeInstanceOf(Array);
    expect((await client.ops.modelFactory.listArtifacts()).artifacts).toBeInstanceOf(Array);
    expect((await client.evals.list()).runs).toBeInstanceOf(Array);
    expect((await client.traces.list({ limit: 1 })).traces).toBeInstanceOf(Array);
    expect((await client.ops.agents.getArchitectWorkspace()).plans).toBeInstanceOf(Array);
    expect((await client.ops.agents.getReimaginerWorkspace()).engagements).toBeInstanceOf(Array);

    expect(tokenResources.sort()).toEqual(["https://api.test.fwdi.ai", "https://bff.test.fwdi.ai"]);
    const apiRequests = requests.filter((r) => !r.url.endsWith("/v1/oauth/token"));
    expect(apiRequests.every((r) => r.method === "GET")).toBe(true);
  });

  it("classifies 403 MISSING_SCOPE cleanly as ForwardApiError for scope-gated parity checks", async () => {
    const client = new ForwardClient({
      apiKey: "fwk_test_scope_check",
      baseUrl: "https://api.test.fwdi.ai",
      gridBaseUrl: "https://bff.test.fwdi.ai",
      maxAttempts: 1,
      fetch: async () =>
        new Response(
          JSON.stringify({
            code: "MISSING_SCOPE",
            message: "Service account lacks required scope 'clusters:read'",
            requestId: "req_scope_1",
            retryable: false,
            missingScope: "clusters:read",
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        ),
    });

    await expect(client.clusters.list()).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ForwardApiError &&
        err.statusCode === 403 &&
        err.code === "MISSING_SCOPE" &&
        err.missingScope === "clusters:read",
    );
  });

  it("passes node syntax validation and keeps nightly workflow and qualify-test invariants aligned", () => {
    const liveScriptPath = path.join(REPO_ROOT, "scripts", "live-test.mjs");
    execFileSync(process.execPath, ["--check", liveScriptPath], { stdio: "pipe" });

    const qualifyWorkflow = readFileSync(path.join(REPO_ROOT, ".github", "workflows", "qualify-test.yml"), "utf8");
    const nightlyWorkflow = readFileSync(
      path.join(REPO_ROOT, ".github", "workflows", "live-test-nightly.yml"),
      "utf8",
    );

    expect(qualifyWorkflow).toContain("environment: sdk-live-test");
    expect(qualifyWorkflow).toContain(".github/workflows/release.yml@$GITHUB_REF");
    expect(qualifyWorkflow).toContain(".github/workflows/live-test-nightly.yml@$GITHUB_REF");

    expect(nightlyWorkflow).toContain("schedule:");
    expect(nightlyWorkflow).toContain("workflow_dispatch:");
    expect(nightlyWorkflow).toContain("uses: ./.github/workflows/qualify-test.yml");
    expect(nightlyWorkflow).toContain('test "$GITHUB_REF" = refs/heads/test || test "$GITHUB_REF" = refs/heads/main');
  });
});
