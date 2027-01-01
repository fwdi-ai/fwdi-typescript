import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MarketplaceGeneratedOperations } from "../src/generated/areas/marketplace.js";
import {
  CONTRACT_SHA256,
  findGeneratedOperation,
  ForwardApiError,
  ForwardClient,
  OPERATION_CATALOG,
  type CreateScheduledIdleWindowRequest,
  type ElasticYieldClusterPolicy,
  type ElasticYieldKillSwitchReceipt,
  type ElasticYieldReclaimReceipt,
  type FetchLike,
  type ListScheduledIdleWindowsResponse,
  type ScheduledIdleWindow,
  type UpdateElasticYieldPolicyRequest,
} from "../src/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

interface RecordedRequest {
  method: string;
  host: string;
  pathname: string;
  searchParams: URLSearchParams;
  headers: Headers;
  rawBody: BodyInit | null | undefined;
  jsonBody?: unknown;
}

function createHarness(handler: (req: RecordedRequest) => Response | Promise<Response>) {
  const requests: RecordedRequest[] = [];
  const tokenAudiences: string[] = [];
  const sleeps: number[] = [];

  const mockFetch: FetchLike = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.toString());
    const headers = new Headers(init?.headers);
    const method = (init?.method ?? "GET").toUpperCase();

    if (url.host === "auth.fwdi.ai" && url.pathname === "/v1/oauth/token") {
      const parsed = JSON.parse(String(init?.body ?? "{}")) as { resource?: string };
      const aud = String(parsed.resource ?? "");
      tokenAudiences.push(aud);
      return Response.json({
        access_token: `tok_${aud}`,
        token_type: "Bearer",
        expires_in: 900,
      });
    }

    let jsonBody: unknown;
    if (typeof init?.body === "string") {
      try {
        jsonBody = JSON.parse(init.body);
      } catch {
        jsonBody = undefined;
      }
    }

    const rec: RecordedRequest = {
      method,
      host: url.host,
      pathname: url.pathname,
      searchParams: url.searchParams,
      headers,
      rawBody: init?.body,
      jsonBody,
    };
    requests.push(rec);
    return handler(rec);
  };

  const client = new ForwardClient({
    clientId: "svc_ey_test",
    clientSecret: "fwsa_test_secret_0123456789",
    orgId: "org_cluster_owner",
    fetch: mockFetch,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });

  return { client, requests, tokenAudiences, sleeps };
}

function sampleWindow(overrides: Partial<ScheduledIdleWindow> = {}): ScheduledIdleWindow {
  return {
    windowId: "eyw_01",
    clusterId: "clu/eu-b200",
    tenantId: "org_cluster_owner",
    clusterTier: "p0a_dedicated",
    lendingMode: "mode_1b_scheduled_window",
    skuId: "b200",
    gpuCount: 64,
    nodeIds: ["node-b200-01", "node-b200-02"],
    startAt: "2027-01-02T00:00:00Z",
    endAt: "2027-01-04T06:00:00Z",
    preReturnBufferSeconds: 3600,
    preReturnDrainAt: "2027-01-04T05:00:00Z",
    clearingRateMultiplier: 2.0,
    status: "scheduled",
    scrubAttested: false,
    admittedWorkloadIds: [],
    createdAt: "2026-12-31T15:00:00Z",
    updatedAt: "2026-12-31T15:00:00Z",
    ...overrides,
  };
}

describe("Elastic Yield Mode 1B Scheduled Windows & Kill-Switch SDK", () => {
  it("registers all 4 Mode 1B & Kill-Switch operations in the 626-operation catalog", () => {
    expect(OPERATION_CATALOG.length).toBe(626);
    expect(CONTRACT_SHA256).toBe("54752c23aab50d7c49e599e7f6b1e4fe3c4dd452fe5e728bbf53452e7b72cbbc");
    expect(OPERATION_CATALOG.filter((op) => op.area === "marketplace").length).toBe(37);

    const listOp = findGeneratedOperation("listElasticYieldScheduledWindows");
    expect(listOp).toMatchObject({
      operationId: "listElasticYieldScheduledWindows",
      method: "GET",
      path: "/v1/exchange/elastic-yield/clusters/{cluster_id}/windows",
      host: "bff.fwdi.ai",
      hostKind: "grid",
      area: "marketplace",
      scopes: ["clusters:read"],
      idempotent: false,
      hasBody: false,
      pathParams: ["cluster_id"],
    });

    const createOp = findGeneratedOperation("createElasticYieldScheduledWindow");
    expect(createOp).toMatchObject({
      operationId: "createElasticYieldScheduledWindow",
      method: "POST",
      path: "/v1/exchange/elastic-yield/clusters/{cluster_id}/windows",
      host: "bff.fwdi.ai",
      hostKind: "grid",
      area: "marketplace",
      scopes: ["clusters:write"],
      idempotent: true,
      hasBody: true,
      pathParams: ["cluster_id"],
    });

    const cancelOp = findGeneratedOperation("cancelElasticYieldScheduledWindow");
    expect(cancelOp).toMatchObject({
      operationId: "cancelElasticYieldScheduledWindow",
      method: "DELETE",
      path: "/v1/exchange/elastic-yield/clusters/{cluster_id}/windows/{window_id}",
      host: "bff.fwdi.ai",
      hostKind: "grid",
      area: "marketplace",
      scopes: ["clusters:write"],
      idempotent: true,
      hasBody: false,
      pathParams: ["cluster_id", "window_id"],
    });

    const killOp = findGeneratedOperation("triggerElasticYieldClusterKillSwitch");
    expect(killOp).toMatchObject({
      operationId: "triggerElasticYieldClusterKillSwitch",
      method: "POST",
      path: "/v1/exchange/elastic-yield/clusters/{cluster_id}/kill-switch",
      host: "bff.fwdi.ai",
      hostKind: "grid",
      area: "marketplace",
      scopes: ["clusters:write"],
      idempotent: true,
      hasBody: false,
      pathParams: ["cluster_id"],
    });
  });

  it("routes all 4 new operations via client.marketplace & client.elasticYield with proper HTTP methods, encoding, idempotency, and typed returns", async () => {
    const createReq: CreateScheduledIdleWindowRequest = {
      startAt: "2027-01-02T00:00:00Z",
      endAt: "2027-01-04T06:00:00Z",
      gpuCount: 64,
      clusterTier: "p0a_dedicated",
      skuId: "b200",
      nodeIds: ["node-b200-01", "node-b200-02"],
      preReturnBufferSeconds: 3600,
      explicitContractualOptIn: true,
      notes: "Weekend idle capacity window",
      awsAccountId: null,
      providerReservationId: "cr_b200_01",
    };

    const { client, requests, tokenAudiences } = createHarness((req) => {
      expect(req.host).toBe("bff.fwdi.ai");
      expect(req.headers.get("authorization")).toBe("Bearer tok_https://bff.fwdi.ai");
      expect(req.headers.get("x-organization-id")).toBe("org_cluster_owner");

      if (req.method === "GET" && req.pathname === "/v1/exchange/elastic-yield/clusters/clu%2Feu-b200/windows") {
        const listResp: ListScheduledIdleWindowsResponse = {
          windows: [sampleWindow()],
        };
        return Response.json(listResp);
      }

      if (req.method === "POST" && req.pathname === "/v1/exchange/elastic-yield/clusters/clu%2Feu-b200/windows") {
        expect(req.headers.get("content-type")).toBe("application/json");
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        expect(req.jsonBody).toEqual(createReq);
        return Response.json(sampleWindow({ windowId: "eyw_created_02", status: "scheduled" }));
      }

      if (
        req.method === "DELETE" &&
        req.pathname === "/v1/exchange/elastic-yield/clusters/clu%2Feu-b200/windows/win%2F2027%231"
      ) {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        expect(req.rawBody).toBeUndefined();
        return Response.json(sampleWindow({ windowId: "win/2027#1", status: "cancelled" }));
      }

      if (req.method === "POST" && req.pathname === "/v1/exchange/elastic-yield/clusters/clu%2Feu-b200/kill-switch") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        expect(req.headers.get("content-length")).toBe("0");
        expect(req.rawBody).toBeUndefined();
        const killReceipt: ElasticYieldKillSwitchReceipt = {
          clusterId: "clu/eu-b200",
          tenantId: "org_cluster_owner",
          killSwitchActivatedAt: "2027-01-02T01:05:00Z",
          elasticYieldDisabled: true,
          lendingLimitSetTo: 0,
          cancelledWindowIds: ["eyw_created_02"],
          cooldownAppliedNodes: ["node-b200-01", "node-b200-02"],
          reclaimReceipt: {
            clusterId: "clu/eu-b200",
            completedAt: "2027-01-02T01:05:18Z",
            evictedP3Pods: 12,
            hbmZeroed: true,
            localNvmeScrubbed: true,
            lendingMode: "mode_1b_scheduled_window",
            minOwnerCooldownSeconds: 900,
            cooldownAppliedNodes: ["node-b200-01", "node-b200-02"],
            reclaimDurationMs: 18_420,
            reclaimId: "rcl_kill_01",
            slaMet: true,
          },
        };
        return Response.json(killReceipt);
      }

      if (req.method === "GET" && req.pathname === "/v1/exchange/elastic-yield/clusters/clu%2Feu-b200") {
        const policy: ElasticYieldClusterPolicy = {
          clusterId: "clu/eu-b200",
          tenantId: "org_cluster_owner",
          clusterTier: "p0a_dedicated",
          elasticYieldEnabled: true,
          lendingLimit: 64,
          defaultLendingMode: "mode_1b_scheduled_window",
          killSwitchActive: false,
          minOwnerCooldownSeconds: 900,
          updatedAt: "2026-12-31T15:00:00Z",
        };
        return Response.json(policy);
      }

      if (req.method === "PUT" && req.pathname === "/v1/exchange/elastic-yield/clusters/clu%2Feu-b200") {
        const body = req.jsonBody as UpdateElasticYieldPolicyRequest;
        const policy: ElasticYieldClusterPolicy = {
          clusterId: "clu/eu-b200",
          tenantId: "org_cluster_owner",
          clusterTier: body.clusterTier ?? "p0a_dedicated",
          elasticYieldEnabled: body.elasticYieldEnabled,
          lendingLimit: body.lendingLimit ?? 0,
          minOwnerCooldownSeconds: body.minOwnerCooldownSeconds ?? 900,
          updatedAt: "2026-12-31T15:10:00Z",
        };
        return Response.json(policy);
      }

      if (req.method === "POST" && req.pathname === "/v1/exchange/elastic-yield/clusters/clu%2Feu-b200/reclaim") {
        const receipt: ElasticYieldReclaimReceipt = {
          clusterId: "clu/eu-b200",
          completedAt: "2027-01-02T01:00:00Z",
          evictedP3Pods: 4,
          hbmZeroed: true,
          localNvmeScrubbed: true,
          lendingMode: "mode_1a_dynamic",
          minOwnerCooldownSeconds: 600,
          cooldownAppliedNodes: ["node-b200-01"],
          reclaimDurationMs: 11_200,
          reclaimId: "rcl_01",
          slaMet: true,
        };
        return Response.json(receipt);
      }

      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.method} ${req.pathname}` }, { status: 404 });
    });

    // 1. Strongly-typed client.elasticYield.* wrapper
    const listed: ListScheduledIdleWindowsResponse = await client.elasticYield.windows.list("clu/eu-b200", {
      query: { status: "scheduled", limit: 25 },
    });
    expect(listed.windows?.[0]?.windowId).toBe("eyw_01");
    expect(listed.windows?.[0]?.lendingMode).toBe("mode_1b_scheduled_window");
    expect(requests[0]?.searchParams.get("status")).toBe("scheduled");
    expect(requests[0]?.searchParams.get("limit")).toBe("25");

    const created: ScheduledIdleWindow = await client.elasticYield.windows.create("clu/eu-b200", createReq, {
      idempotencyKey: "ey-win-create-01",
    });
    expect(created.windowId).toBe("eyw_created_02");
    expect(created.status).toBe("scheduled");
    expect(created.gpuCount).toBe(64);
    expect(requests[1]?.headers.get("idempotency-key")).toBe("ey-win-create-01");

    const cancelled: ScheduledIdleWindow = await client.elasticYield.windows.cancel("clu/eu-b200", "win/2027#1", {
      query: { reason: "owner_override" },
      idempotencyKey: "ey-win-cancel-01",
    });
    expect(cancelled.windowId).toBe("win/2027#1");
    expect(cancelled.status).toBe("cancelled");
    expect(requests[2]?.searchParams.get("reason")).toBe("owner_override");
    expect(requests[2]?.headers.get("idempotency-key")).toBe("ey-win-cancel-01");

    const killReceipt: ElasticYieldKillSwitchReceipt = await client.elasticYield.killSwitch("clu/eu-b200", {
      idempotencyKey: "ey-kill-01",
    });
    expect(killReceipt.elasticYieldDisabled).toBe(true);
    expect(killReceipt.lendingLimitSetTo).toBe(0);
    expect(killReceipt.cancelledWindowIds).toEqual(["eyw_created_02"]);
    expect(killReceipt.cooldownAppliedNodes).toEqual(["node-b200-01", "node-b200-02"]);
    expect(killReceipt.reclaimReceipt?.slaMet).toBe(true);
    expect(killReceipt.reclaimReceipt?.lendingMode).toBe("mode_1b_scheduled_window");
    expect(requests[3]?.headers.get("idempotency-key")).toBe("ey-kill-01");

    // Existing policy & reclaim operations on client.elasticYield
    const policy: ElasticYieldClusterPolicy = await client.elasticYield.getPolicy("clu/eu-b200");
    expect(policy.defaultLendingMode).toBe("mode_1b_scheduled_window");
    expect(policy.minOwnerCooldownSeconds).toBe(900);

    const updatedPolicy: ElasticYieldClusterPolicy = await client.elasticYield.updatePolicy("clu/eu-b200", {
      elasticYieldEnabled: true,
      clusterTier: "p0a_dedicated",
      lendingLimit: 32,
      minOwnerCooldownSeconds: 1200,
    });
    expect(updatedPolicy.lendingLimit).toBe(32);
    expect(updatedPolicy.minOwnerCooldownSeconds).toBe(1200);

    const reclaimReceipt: ElasticYieldReclaimReceipt = await client.elasticYield.reclaim("clu/eu-b200");
    expect(reclaimReceipt.reclaimId).toBe("rcl_01");
    expect(reclaimReceipt.slaMet).toBe(true);

    // 2. Direct generated client.marketplace.* & subpath MarketplaceGeneratedOperations parity
    expect(client.marketplace).toBeInstanceOf(MarketplaceGeneratedOperations);
    expect(client.marketplace).toBe(client.ops.marketplace);

    const rawListed = await client.marketplace.listElasticYieldScheduledWindows("clu/eu-b200");
    expect(Array.isArray(rawListed.windows)).toBe(true);

    const rawCreated = await client.marketplace.createElasticYieldScheduledWindow("clu/eu-b200", createReq);
    expect(rawCreated.windowId).toBe("eyw_created_02");

    const rawCancelled = await client.marketplace.cancelElasticYieldScheduledWindow("clu/eu-b200", "win/2027#1");
    expect(rawCancelled.status).toBe("cancelled");

    const rawKilled = await client.marketplace.triggerElasticYieldClusterKillSwitch("clu/eu-b200");
    expect(rawKilled.elasticYieldDisabled).toBe(true);

    expect(tokenAudiences).toEqual(["https://bff.fwdi.ai"]);
    expect(requests.length).toBe(11);
  });

  it("retries transient 503 on kill-switch with identical Idempotency-Key and surfaces structured ForwardApiError on 403/409", async () => {
    let killAttempts = 0;
    const { client, requests, sleeps } = createHarness((req) => {
      if (req.method === "POST" && req.pathname === "/v1/exchange/elastic-yield/clusters/clu_retry/kill-switch") {
        killAttempts += 1;
        if (killAttempts === 1) {
          return Response.json(
            {
              code: "SERVICE_UNAVAILABLE",
              message: "Reclaim coordinator restarting",
              requestId: "req_kill_retry_1",
              retryable: true,
              retryAfterSeconds: 1,
            },
            { status: 503, headers: { "Retry-After": "1" } },
          );
        }
        return Response.json({
          clusterId: "clu_retry",
          tenantId: "org_cluster_owner",
          killSwitchActivatedAt: "2027-01-02T01:10:00Z",
          elasticYieldDisabled: true,
          lendingLimitSetTo: 0,
        });
      }

      if (req.method === "POST" && req.pathname === "/v1/exchange/elastic-yield/clusters/clu_denied/windows") {
        return Response.json(
          {
            code: "MISSING_SCOPE",
            message: "Missing required scope 'clusters:write'",
            requestId: "req_ey_403",
            retryable: false,
            missingScope: "clusters:write",
          },
          { status: 403, headers: { "X-Request-Id": "req_ey_403" } },
        );
      }

      return Response.json({ code: "NOT_FOUND", message: "missing" }, { status: 404 });
    });

    const receipt = await client.elasticYield.killSwitch("clu_retry");
    expect(receipt.elasticYieldDisabled).toBe(true);
    expect(killAttempts).toBe(2);
    expect(sleeps).toEqual([1000]);
    const key1 = requests[0]?.headers.get("idempotency-key");
    const key2 = requests[1]?.headers.get("idempotency-key");
    expect(key1).toBeTruthy();
    expect(key1).toBe(key2);

    let caught: unknown;
    try {
      await client.elasticYield.windows.create("clu_denied", {
        startAt: "2027-01-02T00:00:00Z",
        endAt: "2027-01-03T00:00:00Z",
        gpuCount: 8,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ForwardApiError);
    const apiErr = caught as ForwardApiError;
    expect(apiErr.statusCode).toBe(403);
    expect(apiErr.code).toBe("MISSING_SCOPE");
    expect(apiErr.missingScope).toBe("clusters:write");
    expect(apiErr.requestId).toBe("req_ey_403");
  });

  it("generates clean Mintlify SDK docs covering all 596 operations and the 4 Mode 1B & Kill-Switch operations", () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "fwdi-ts-docs-"));
    try {
      execFileSync(process.execPath, [path.join(repoRoot, "scripts", "generate-sdk-docs.mjs"), "--out", outDir], {
        cwd: repoRoot,
        stdio: "pipe",
      });

      const overview = fs.readFileSync(path.join(outDir, "overview.mdx"), "utf8");
      const clientDoc = fs.readFileSync(path.join(outDir, "client.mdx"), "utf8");
      const typesDoc = fs.readFileSync(path.join(outDir, "types.mdx"), "utf8");

      // Zero leaked private transport members
      expect(overview).not.toContain("transports.");
      expect(clientDoc).not.toContain("transports.");

      // Exact 626 generated ops under client.ops, 37 under client.marketplace, 7 under client.elasticYield
      const opsMatches = clientDoc.match(/^### `client\.ops\./gm) ?? [];
      const marketplaceMatches = clientDoc.match(/^### `client\.marketplace\./gm) ?? [];
      const elasticYieldMatches = clientDoc.match(/^### `client\.elasticYield\./gm) ?? [];
      expect(opsMatches.length).toBe(626);
      expect(marketplaceMatches.length).toBe(37);
      expect(elasticYieldMatches.length).toBe(7);

      // All 4 new operations & exported types present
      for (const opName of [
        "listElasticYieldScheduledWindows",
        "createElasticYieldScheduledWindow",
        "cancelElasticYieldScheduledWindow",
        "triggerElasticYieldClusterKillSwitch",
      ]) {
        expect(clientDoc).toContain(`### \`client.ops.marketplace.${opName}\``);
        expect(clientDoc).toContain(`### \`client.marketplace.${opName}\``);
      }

      for (const typeName of [
        "CreateScheduledIdleWindowRequest",
        "ScheduledIdleWindow",
        "ListScheduledIdleWindowsResponse",
        "ElasticYieldKillSwitchReceipt",
        "ElasticYieldClusterPolicy",
        "UpdateElasticYieldPolicyRequest",
        "ElasticYieldReclaimReceipt",
      ]) {
        expect(typesDoc).toContain(`\`${typeName}\``);
      }
    } finally {
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });
});
