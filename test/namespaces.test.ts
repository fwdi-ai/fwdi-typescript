import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ForwardApiError, ForwardClient, ServiceAccountTokenProvider, type FetchLike } from "../src/index.js";

interface RecordedRequest {
  method: string;
  host: string;
  pathname: string;
  searchParams: URLSearchParams;
  headers: Headers;
  body: BodyInit | null | undefined;
  jsonBody?: unknown;
}

function createHarness(
  handler: (req: RecordedRequest) => Response | Promise<Response>,
  opts?: { orgId?: string; clientId?: string; clientSecret?: string; apiKey?: string },
) {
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
      body: init?.body,
      jsonBody,
    };
    requests.push(rec);
    return handler(rec);
  };

  const client = new ForwardClient({
    ...(opts?.apiKey
      ? { apiKey: opts.apiKey }
      : {
          clientId: opts?.clientId ?? "svc_test_01",
          clientSecret: opts?.clientSecret ?? "fwsa_test_secret_0123456789",
        }),
    orgId: opts?.orgId ?? "org_acme",
    fetch: mockFetch,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });

  return { client, requests, tokenAudiences, sleeps };
}

describe("Expanded existing namespaces (serviceAccounts, batches, agents)", () => {
  it("supports complete serviceAccounts lifecycle on auth.fwdi.ai with URL encoding", async () => {
    const { client, requests, tokenAudiences } = createHarness((req) => {
      expect(req.host).toBe("auth.fwdi.ai");
      expect(req.headers.get("authorization")).toBe("Bearer tok_https://auth.fwdi.ai");

      if (req.method === "GET" && req.pathname === "/v1/organizations/org%2F1/service-accounts") {
        return Response.json({ service_accounts: [{ service_account_id: "svc_1", name: "ci" }], total: 1 });
      }
      if (req.method === "POST" && req.pathname === "/v1/organizations/org_acme/service-accounts") {
        return Response.json({
          service_account: { service_account_id: "svc_2", name: "deployer" },
          client_secret: "fwsa_initial_secret_0123456789",
        });
      }
      if (req.method === "GET" && req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2") {
        return Response.json({
          service_account_id: "svc/2",
          organization_id: "org_acme",
          name: "deployer",
          owner_contact: "ops@example.com",
          scopes: ["deployments:read"],
          status: "active",
          active: true,
          credentials: [
            {
              credential_id: "cred_1",
              service_account_id: "svc/2",
              name: "primary",
              key_prefix: "fwsa_abcd",
              active: true,
              expires_at: "2027-01-01T00:00:00Z",
            },
          ],
        });
      }
      if (req.method === "PATCH" && req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2") {
        return Response.json({ service_account_id: "svc/2", name: "deployer-v2", scopes: ["models:read"] });
      }
      if (req.method === "POST" && req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2/disable") {
        return Response.json({ service_account_id: "svc/2", status: "disabled", active: false });
      }
      if (req.method === "POST" && req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2/enable") {
        return Response.json({ service_account_id: "svc/2", status: "active", active: true });
      }
      if (req.method === "POST" && req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2/credentials") {
        return Response.json({
          credential: { credential_id: "cred_2", name: "rot", key_prefix: "fwsa_efgh", active: true },
          client_secret: "fwsa_rotated_secret_0123456789",
          revoked_credential_id: "cred_1",
        });
      }
      if (
        req.method === "DELETE" &&
        req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2/credentials/cred%2F2"
      ) {
        return Response.json({ status: "revoked", credential_id: "cred/2" });
      }
      if (
        req.method === "GET" &&
        req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2/federation-rules"
      ) {
        return Response.json({ federation_rules: [{ rule_id: "rule_1", provider: "github_actions" }], total: 1 });
      }
      if (
        req.method === "POST" &&
        req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2/federation-rules"
      ) {
        return Response.json({ rule: { rule_id: "rule_2", provider: "github_actions" } });
      }
      if (
        req.method === "DELETE" &&
        req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2/federation-rules/rule%2F2"
      ) {
        return Response.json({ status: "revoked", rule_id: "rule/2" });
      }
      if (req.method === "DELETE" && req.pathname === "/v1/organizations/org_acme/service-accounts/svc%2F2") {
        return Response.json({ status: "deleted", service_account_id: "svc/2" });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.method} ${req.pathname}` }, { status: 404 });
    });

    const listed = await client.serviceAccounts.list("org/1");
    expect(listed.service_accounts[0]?.service_account_id).toBe("svc_1");

    const created = await client.serviceAccounts.create({
      name: "deployer",
      owner_contact: "ops@example.com",
      scopes: ["deployments:read"],
      issue_initial_credential: true,
    });
    expect(created.service_account.service_account_id).toBe("svc_2");

    const fetched = await client.serviceAccounts.get("svc/2");
    expect(fetched.name).toBe("deployer");

    const creds = await client.serviceAccounts.listCredentials("svc/2");
    expect(creds.total).toBe(1);
    expect(creds.credentials[0]?.credential_id).toBe("cred_1");

    const updated = await client.serviceAccounts.update("svc/2", { name: "deployer-v2", scopes: ["models:read"] });
    expect(updated.name).toBe("deployer-v2");

    expect((await client.serviceAccounts.disable("svc/2")).active).toBe(false);
    expect((await client.serviceAccounts.enable("svc/2")).active).toBe(true);

    const newCred = await client.serviceAccounts.createCredential("svc/2", {
      name: "rot",
      expires_in_days: 30,
      revoke_credential_id: "cred_1",
    });
    expect(newCred.credential.credential_id).toBe("cred_2");
    expect(newCred.revoked_credential_id).toBe("cred_1");

    expect((await client.serviceAccounts.revokeCredential("svc/2", "cred/2")).status).toBe("revoked");

    const rules = await client.serviceAccounts.listFederationRules("svc/2");
    expect(rules.federation_rules[0]?.rule_id).toBe("rule_1");

    const addedRule = await client.serviceAccounts.addFederationRule("svc/2", {
      name: "gh-ci",
      provider: "github_actions",
      issuer: "https://token.actions.githubusercontent.com",
      audience: "https://auth.fwdi.ai",
      subject_match: { repository: "acme/app" },
    });
    expect(addedRule.rule.rule_id).toBe("rule_2");

    expect((await client.serviceAccounts.deleteFederationRule("svc/2", "rule/2")).status).toBe("revoked");
    expect((await client.serviceAccounts.delete("svc/2")).status).toBe("deleted");
    expect(tokenAudiences).toEqual(["https://auth.fwdi.ai"]);
    expect(requests.length).toBe(13);
  });

  it("supports batches create (idempotent), iterate (cursor pagination), and wait (polling) on bff.fwdi.ai", async () => {
    let pollStep = 0;
    const { client, requests, sleeps } = createHarness((req) => {
      expect(req.host).toBe("bff.fwdi.ai");
      expect(req.headers.get("authorization")).toBe("Bearer tok_https://bff.fwdi.ai");

      if (req.method === "POST" && req.pathname === "/v1/batch/jobs") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        return Response.json({ id: "batch_1", status: "pending", ...(req.jsonBody as Record<string, unknown>) });
      }
      if (req.method === "GET" && req.pathname === "/v1/batch/jobs") {
        const after = req.searchParams.get("after");
        if (!after) {
          return Response.json({
            jobs: [{ id: "batch_1", status: "running" }, { id: "batch_2", status: "succeeded" }],
            nextCursor: "cur_b2",
            hasMore: true,
          });
        }
        expect(after).toBe("cur_b2");
        return Response.json({
          jobs: [{ id: "batch_3", status: "succeeded" }],
          nextCursor: null,
          hasMore: false,
        });
      }
      if (req.method === "GET" && req.pathname === "/v1/batch/jobs/batch_1") {
        pollStep += 1;
        if (pollStep === 1) {
          return Response.json(
            { id: "batch_1", status: "running" },
            { headers: { "X-Poll-After": "2" } },
          );
        }
        return Response.json({ id: "batch_1", status: "succeeded" });
      }
      if (req.method === "POST" && req.pathname === "/v1/batch/jobs/batch_1/cancel") {
        return Response.json({ id: "batch_1", status: "cancelled" });
      }
      return Response.json({ code: "NOT_FOUND", message: "missing" }, { status: 404 });
    });

    const created = await client.batches.create({
      modelId: "open/qwen3.8-flash",
      inputUri: "s3://bucket/in.jsonl",
      outputUri: "s3://bucket/out.jsonl",
    });
    expect(created.id).toBe("batch_1");

    const ids: string[] = [];
    for await (const job of client.batches.iterate({ limit: 2 })) {
      ids.push(job.id);
    }
    expect(ids).toEqual(["batch_1", "batch_2", "batch_3"]);

    const finalJob = await client.batches.wait("batch_1");
    expect(finalJob.status).toBe("succeeded");
    expect(sleeps).toEqual([2000]);

    const cancelled = await client.batches.cancel("batch_1");
    expect(cancelled.status).toBe("cancelled");
    expect(requests.length).toBe(6);
  });

  it("supports agents catalog, estimate, delegate, listRuns, idempotency lookup, receipt, resume, cancel, and wait", async () => {
    let polls = 0;
    const { client, requests, tokenAudiences } = createHarness((req) => {
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/agents/catalog") {
        return Response.json({ agents: [{ id: "forward_triage", name: "Triage" }] });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/agents/runs") {
        expect(req.searchParams.get("limit")).toBe("15");
        return Response.json({ runs: [{ run_id: "run_1", status: "completed" }] });
      }
      if (req.host === "api.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/agent/estimate") {
        expect(req.jsonBody).toEqual({
          goal: "summarize",
          tools: ["search"],
          tier_policy: "flash_first",
          history_length: 2,
        });
        return Response.json({ estimated_acu: 1.5, recommended_tier: "flash" });
      }
      if (req.host === "api.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/agent/delegate") {
        expect(req.headers.get("idempotency-key")).toBe("idem-agent-1");
        return Response.json({ run_id: "run_1", status: "running" });
      }
      if (
        req.host === "api.fwdi.ai" &&
        req.method === "GET" &&
        req.pathname === "/v1/agent/runs/by-idempotency/idem%2Fkey%201"
      ) {
        return Response.json({ run_id: "run_1", status: "running" });
      }
      if (req.host === "api.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/agent/runs/run_1") {
        polls += 1;
        return Response.json({ run_id: "run_1", status: polls === 1 ? "running" : "awaiting_approval" });
      }
      if (req.host === "api.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/agent/runs/run_1/receipt") {
        return Response.json({ run_id: "run_1", total_acu: 1.2 });
      }
      if (req.host === "api.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/agent/runs/run_1/resume") {
        expect(req.jsonBody).toEqual({ decision: "approve", note: "looks good" });
        return Response.json({ run_id: "run_1", status: "completed" });
      }
      if (req.host === "api.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/agent/runs/run_1/cancel") {
        return Response.json({ run_id: "run_1", status: "cancelled" });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.host}${req.pathname}` }, { status: 404 });
    });

    expect((await client.agents.catalog()).agents?.[0]?.id).toBe("forward_triage");
    expect(
      (
        await client.agents.estimate({
          goal: "summarize",
          tools: ["search"],
          tier_policy: "flash-first",
          history_length: 2,
        })
      ).estimated_acu,
    ).toBe(1.5);
    expect((await client.agents.delegate({ goal: "summarize" }, { idempotencyKey: "idem-agent-1" })).run_id).toBe(
      "run_1",
    );
    expect((await client.agents.listRuns({ limit: 15 })).runs?.[0]?.run_id).toBe("run_1");
    expect((await client.agents.getRunByIdempotencyKey("idem/key 1")).run_id).toBe("run_1");
    expect((await client.agents.wait("run_1")).status).toBe("awaiting_approval");
    expect((await client.agents.getReceipt("run_1")).total_acu).toBe(1.2);
    expect((await client.agents.resume("run_1", { decision: "approve", note: "looks good" })).status).toBe("completed");
    expect((await client.agents.cancel("run_1")).status).toBe("cancelled");

    expect(new Set(tokenAudiences)).toEqual(new Set(["https://bff.fwdi.ai", "https://api.fwdi.ai"]));
    expect(requests.length).toBe(10);
  });
});

describe("New ForwardClient namespaces (files, usage, keys, clusters, sandboxes, training)", () => {
  it("supports files list, get, upload (multipart & json), download, and delete on bff.fwdi.ai", async () => {
    const { client, requests } = createHarness((req) => {
      expect(req.host).toBe("bff.fwdi.ai");
      if (req.method === "GET" && req.pathname === "/v1/files") {
        expect(req.searchParams.get("purpose")).toBe("batch");
        expect(req.searchParams.get("limit")).toBe("25");
        return Response.json({ object: "list", data: [{ id: "file-1", filename: "a.jsonl", bytes: 12, created_at: 1, purpose: "batch" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/files/file%2F1") {
        return Response.json({ id: "file/1", filename: "a.jsonl", bytes: 12, created_at: 1, purpose: "batch" });
      }
      if (req.method === "POST" && req.pathname === "/v1/files") {
        if (req.body instanceof FormData) {
          expect(req.body.get("purpose")).toBe("batch");
          expect(req.body.get("file")).toBeInstanceOf(Blob);
          expect(req.headers.get("content-type")).toBeNull();
          return Response.json({ id: "file-mp", filename: "in.jsonl", bytes: 18, created_at: 2, purpose: "batch" });
        }
        const json = req.jsonBody as Record<string, unknown>;
        expect(json.filename).toBe("in.jsonl");
        expect(json.purpose).toBe("evals");
        expect(typeof json.content_base64).toBe("string");
        return Response.json({ id: "file-json", filename: "in.jsonl", bytes: 4, created_at: 3, purpose: "evals" });
      }
      if (req.method === "GET" && req.pathname === "/v1/files/file-mp/content") {
        return new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { "content-type": "application/octet-stream" },
        });
      }
      if (req.method === "DELETE" && req.pathname === "/v1/files/file-mp") {
        return Response.json({ id: "file-mp", object: "file", deleted: true });
      }
      return Response.json({ code: "NOT_FOUND", message: "missing" }, { status: 404 });
    });

    expect((await client.files.list({ purpose: "batch", limit: 25 })).data.length).toBe(1);
    expect((await client.files.get("file/1")).id).toBe("file/1");

    const mp = await client.files.upload({
      filename: "in.jsonl",
      content: new TextEncoder().encode('{"custom_id":"1"}\n'),
      purpose: "batch",
    });
    expect(mp.id).toBe("file-mp");

    const jup = await client.files.upload({
      filename: "in.jsonl",
      content: new Uint8Array([10, 20, 30, 40]),
      purpose: "evals",
      mode: "json",
    });
    expect(jup.id).toBe("file-json");

    const downloaded = await client.files.download("file-mp");
    expect(Array.from(downloaded)).toEqual([1, 2, 3, 4]);

    expect((await client.files.delete("file-mp")).deleted).toBe(true);
    expect(requests.length).toBe(6);
  });

  it("supports usage summary, alerts, quota, check, and exportCsv on bff.fwdi.ai", async () => {
    const { client } = createHarness((req) => {
      expect(req.host).toBe("bff.fwdi.ai");
      if (req.method === "GET" && req.pathname === "/v1/usage") {
        expect(req.searchParams.get("from")).toBe("1700000000");
        expect(req.searchParams.get("to")).toBe("1700086400");
        return Response.json({ totalAcu: 42.5, totalUsd: 12.75 });
      }
      if (req.method === "GET" && req.pathname === "/v1/usage/alerts") {
        return Response.json({ alerts: [{ id: "al_1", severity: "warning" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/usage/quota") {
        return Response.json({ allowed: true, remainingAcu: 957.5 });
      }
      if (req.method === "POST" && req.pathname === "/v1/usage/authorization-check") {
        expect(req.jsonBody).toEqual({ estimatedAcu: 10, estimatedCredits: 100000 });
        return Response.json({ allowed: true, estimatedAcu: 10, remainingAcu: 957.5 });
      }
      if (req.method === "GET" && req.pathname === "/v1/usage/export") {
        expect(req.searchParams.get("format")).toBe("csv");
        expect(req.searchParams.get("from")).toBe("1700000000");
        return new Response("timestamp,acu,usd\n1700000001,1.0,0.30\n", {
          status: 200,
          headers: { "content-type": "text/csv" },
        });
      }
      return Response.json({ code: "NOT_FOUND", message: "missing" }, { status: 404 });
    });

    expect((await client.usage.summary({ from: "1700000000", to: "1700086400" })).totalAcu).toBe(42.5);
    expect((await client.usage.alerts()).alerts[0]?.id).toBe("al_1");
    expect((await client.usage.quota()).remainingAcu).toBe(957.5);
    expect((await client.usage.check({ estimatedAcu: 10, estimatedCredits: 100000 })).allowed).toBe(true);
    expect(await client.usage.exportCsv({ from: "1700000000" })).toContain("timestamp,acu,usd");
  });

  it("supports keys list, create, revoke, and safe rotate (both success and failed-verify retention)", async () => {
    let verifyHealthy = true;
    const deletedKeys: string[] = [];
    const { client } = createHarness((req) => {
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/keys") {
        return Response.json({ keys: [{ id: "key_old", name: "ci" }] });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/keys") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        return Response.json({
          key: { id: "key_new", name: "ci-rotated", purpose: "inference" },
          secret: "fwk_rotated_secret_abcdef123456",
        });
      }
      if (req.host === "api.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/models") {
        expect(req.headers.get("authorization")).toBe("Bearer fwk_rotated_secret_abcdef123456");
        if (!verifyHealthy) {
          return Response.json(
            { code: "INVALID_TOKEN", message: "Rejected key fwk_rotated_secret_abcdef123456", retryable: false },
            { status: 401 },
          );
        }
        return Response.json({ object: "list", data: [{ id: "grid-auto" }] });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "DELETE" && req.pathname.startsWith("/v1/keys/")) {
        const id = decodeURIComponent(req.pathname.slice("/v1/keys/".length));
        deletedKeys.push(id);
        return Response.json({ id, status: "revoked" });
      }
      return Response.json({ code: "NOT_FOUND", message: "missing" }, { status: 404 });
    });

    expect((await client.keys.list()).keys[0]?.id).toBe("key_old");
    expect((await client.keys.create({ name: "ci-rotated", purpose: "inference" })).secret).toBe(
      "fwk_rotated_secret_abcdef123456",
    );

    const rotated = await client.keys.rotate("key_old", { name: "ci-rotated", purpose: "inference" });
    expect(rotated.status).toBe("rotated");
    expect(rotated.oldKeyRevoked).toBe(true);
    expect(rotated.newKeyId).toBe("key_new");
    expect(deletedKeys).toEqual(["key_old"]);

    // When verification fails, old key MUST NOT be revoked and secret MUST be redacted
    verifyHealthy = false;
    const retained = await client.keys.rotate("key_keep", { name: "ci-bad" });
    expect(retained.status).toBe("verification_failed_old_key_retained");
    expect(retained.oldKeyRevoked).toBe(false);
    expect(retained.verificationError).not.toContain("fwk_rotated_secret_abcdef123456");
    expect(deletedKeys).toEqual(["key_old"]);

    expect((await client.keys.revoke("key/direct")).status).toBe("revoked");
    expect(deletedKeys).toEqual(["key_old", "key/direct"]);
  });

  it("supports all clusters operations on bff.fwdi.ai", async () => {
    const { client } = createHarness((req) => {
      expect(req.host).toBe("bff.fwdi.ai");
      if (req.method === "GET" && req.pathname === "/v1/clusters") {
        return Response.json({ clusters: [{ id: "clu_1", status: "ready" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1") {
        return Response.json({ id: "clu_1", status: "ready", region: "us-central1" });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/kubeconfig") {
        expect(req.searchParams.get("authMode")).toBe("token");
        return Response.json({ clusterId: "clu_1", kubeconfig: "apiVersion: v1\nkind: Config\n" });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/addons") {
        return Response.json({ addons: [{ addonId: "kuberay-crds", status: "installed" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/observability") {
        return Response.json({ prometheus: "healthy" });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/provisioning-status") {
        return Response.json({ phase: "ready" });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/logs") {
        return Response.json({ clusterId: "clu_1", logs: ["booted"] });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/contract-delivery/snapshot") {
        expect(req.searchParams.get("environment")).toBe("prod");
        return Response.json({ uptimePct: 99.99 });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/contract-delivery/reconciliation") {
        expect(req.searchParams.get("environment")).toBe("prod");
        return Response.json({ drift: false });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/audit-logs/events") {
        expect(req.searchParams.get("format")).toBe("json");
        expect(req.searchParams.get("verb")).toBe("create");
        expect(req.searchParams.get("namespace")).toBe("workloads");
        expect(req.searchParams.get("minStatusCode")).toBe("400");
        expect(req.searchParams.get("limit")).toBe("20");
        return Response.json({ events: [{ auditID: "aud_1", verb: "create" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/upgrade-paths") {
        expect(req.searchParams.get("targetKubernetesTrack")).toBe("lts");
        expect(req.searchParams.get("allowMultiHop")).toBe("false");
        return Response.json({ paths: [{ targetVersion: "1.32.4" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/clu_1/hardware-faults") {
        expect(req.searchParams.get("status")).toBe("open");
        expect(req.searchParams.get("limit")).toBe("10");
        return Response.json({ incidents: [{ incidentId: "inc_1", status: "open" }] });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.pathname}` }, { status: 404 });
    });

    expect((await client.clusters.list()).clusters[0]?.id).toBe("clu_1");
    expect((await client.clusters.get("clu_1")).region).toBe("us-central1");
    expect((await client.clusters.kubeconfig("clu_1", { authMode: "bearer" })).kubeconfig).toContain("kind: Config");
    expect((await client.clusters.addons("clu_1")).addons?.[0]?.addonId).toBe("kuberay-crds");

    const health = await client.clusters.health("clu_1");
    expect(health.observability).toEqual({ prometheus: "healthy" });
    expect(health.provisioningStatus).toEqual({ phase: "ready" });

    expect((await client.clusters.events("clu_1")).logs).toEqual(["booted"]);

    const sla = await client.clusters.sla("clu_1", { environment: "prod" });
    expect(sla.snapshot).toEqual({ uptimePct: 99.99 });
    expect(sla.reconciliation).toEqual({ drift: false });

    const audit = await client.clusters.auditLogs("clu_1", {
      verb: "create",
      namespace: "workloads",
      minStatusCode: 400,
      limit: 20,
    });
    expect(audit.events?.[0]?.auditID).toBe("aud_1");

    const maint = await client.clusters.maintenance("clu_1", {
      targetKubernetesTrack: "lts",
      allowMultiHop: false,
    });
    expect(maint.paths?.[0]).toEqual({ targetVersion: "1.32.4" });

    const faults = await client.clusters.hardwareFaults("clu_1", { status: "open", limit: 10 });
    expect(faults.incidents?.[0]?.incidentId).toBe("inc_1");
  });

  it("supports sandboxes and training (including datasets and plans) on bff.fwdi.ai", async () => {
    const { client } = createHarness((req) => {
      expect(req.host).toBe("bff.fwdi.ai");
      // Sandboxes
      if (req.method === "GET" && req.pathname === "/v1/sandboxes") {
        return Response.json({ sandboxes: [{ id: "sbx_1", status: "running" }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        return Response.json({ id: "sbx_2", status: "running" });
      }
      if (req.method === "GET" && req.pathname === "/v1/sandboxes/sbx_2") {
        return Response.json({ id: "sbx_2", status: "running" });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_2/exec") {
        expect(req.jsonBody).toEqual({ command: "pytest", workdir: "/workspace" });
        return Response.json({ exitCode: 0, stdout: "ok" });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_2/snapshot") {
        expect(req.jsonBody).toEqual({ name: "snap-1" });
        return Response.json({ snapshotId: "snap_1", status: "ready" });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_2/fork") {
        expect(req.jsonBody).toEqual({ count: 3, withMemory: true, name: "rollout", prefix: "rollout" });
        return Response.json({ forks: [{ id: "sbx_f1" }, { id: "sbx_f2" }, { id: "sbx_f3" }] });
      }
      if (req.method === "DELETE" && req.pathname === "/v1/sandboxes/sbx_2") {
        return Response.json({ id: "sbx_2", status: "terminated", deleted: true });
      }

      // Training
      if (req.method === "GET" && req.pathname === "/v1/training/jobs") {
        return Response.json({ jobs: [{ id: "trn_1", status: "running" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/training/jobs/trn_1") {
        return Response.json({ id: "trn_1", status: "running" });
      }
      if (req.method === "POST" && req.pathname === "/v1/training/jobs") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        return Response.json({ id: "trn_2", status: "queued" });
      }
      if (req.method === "POST" && req.pathname === "/v1/training/jobs/trn_2:pause") {
        expect(req.jsonBody).toEqual({ reason: "inspect" });
        return Response.json({ id: "trn_2", status: "paused" });
      }
      if (req.method === "POST" && req.pathname === "/v1/training/jobs/trn_2:resume") {
        return Response.json({ id: "trn_2", status: "running" });
      }
      if (req.method === "POST" && req.pathname === "/v1/training/jobs/trn_2:cancel") {
        return Response.json({ id: "trn_2", status: "cancelled" });
      }
      if (req.method === "GET" && req.pathname === "/v1/training/jobs/trn_2/events") {
        return Response.json({ events: [{ step: 100, loss: 0.42 }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/training/jobs/trn_2/checkpoints") {
        return Response.json({ checkpoints: [{ step: 100, uri: "s3://ckpts/100" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/training/datasets") {
        return Response.json({ datasets: [{ id: "ds_1", name: "legal-qa" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/training/datasets/ds_1") {
        return Response.json({ id: "ds_1", rowCount: 5000 });
      }
      if (req.method === "GET" && req.pathname === "/v1/training/plans") {
        return Response.json({ plans: [{ id: "plan_1", status: "draft" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/training/plans/plan_1") {
        return Response.json({ id: "plan_1", status: "draft" });
      }
      if (req.method === "POST" && req.pathname === "/v1/training/plans/plan_1:approve") {
        expect(req.jsonBody).toEqual({ notes: "approved for run" });
        return Response.json({ id: "plan_1", status: "approved" });
      }
      if (req.method === "POST" && req.pathname === "/v1/training/plans/plan_1:submit") {
        return Response.json({ id: "plan_1", status: "submitted" });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.pathname}` }, { status: 404 });
    });

    // Sandboxes assertions
    expect((await client.sandboxes.list()).sandboxes[0]?.id).toBe("sbx_1");
    expect((await client.sandboxes.create({ name: "dev", image: "python:3.12" })).id).toBe("sbx_2");
    expect((await client.sandboxes.get("sbx_2")).status).toBe("running");
    expect((await client.sandboxes.exec("sbx_2", { command: "pytest" })).exitCode).toBe(0);
    expect((await client.sandboxes.snapshot("sbx_2", { name: "snap-1" })).snapshotId).toBe("snap_1");
    expect((await client.sandboxes.fork("sbx_2", { count: 3, prefix: "rollout" })).forks?.length).toBe(3);
    expect((await client.sandboxes.delete("sbx_2")).deleted).toBe(true);

    // Training assertions
    expect((await client.training.list()).jobs?.[0]?.id).toBe("trn_1");
    expect((await client.training.get("trn_1")).status).toBe("running");
    expect((await client.training.submit({ kind: "sft", baseModel: "open/qwen3.8-flash", datasetId: "ds_1" })).id).toBe(
      "trn_2",
    );
    expect((await client.training.pause("trn_2", { reason: "inspect" })).status).toBe("paused");
    expect((await client.training.resume("trn_2")).status).toBe("running");
    expect((await client.training.cancel("trn_2")).status).toBe("cancelled");
    expect((await client.training.events("trn_2")).events?.length).toBe(1);
    expect((await client.training.checkpoints("trn_2")).checkpoints?.length).toBe(1);
    expect((await client.training.datasets.list()).datasets?.[0]?.id).toBe("ds_1");
    expect((await client.training.datasets.get("ds_1")).rowCount).toBe(5000);
    expect((await client.training.plans.list()).plans?.[0]?.id).toBe("plan_1");
    expect((await client.training.plans.get("plan_1")).status).toBe("draft");
    expect((await client.training.plans.approve("plan_1", { notes: "approved for run" })).status).toBe("approved");
    expect((await client.training.plans.submit("plan_1")).status).toBe("submitted");
  });
});

describe("New ForwardClient namespaces (evals, traces, volumes, templates, apps, compute, webhooks, audit, policy, health)", () => {
  it("supports evals, traces, volumes, templates, apps, and compute on bff.fwdi.ai", async () => {
    const { client } = createHarness((req) => {
      expect(req.host).toBe("bff.fwdi.ai");
      // Evals
      if (req.method === "GET" && req.pathname === "/v1/evaluations/hosted") {
        return Response.json({ runs: [{ id: "ev_1", status: "completed" }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/evaluations/hosted") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        return Response.json({ id: "ev_2", status: "running" });
      }
      if (req.method === "POST" && req.pathname === "/v1/evaluations") {
        return Response.json({ score: 0.94, passed: true });
      }
      if (req.method === "GET" && req.pathname === "/v1/evaluations/leaderboard") {
        expect(req.searchParams.get("environmentSlug")).toBe("math-v1");
        return Response.json({ entries: [{ modelId: "open/qwen3.8-flash", score: 0.94 }] });
      }
      // Traces
      if (req.method === "GET" && req.pathname === "/v1/traces") {
        expect(req.searchParams.get("source")).toBe("agent");
        expect(req.searchParams.get("maxReward")).toBe("0.5");
        expect(req.searchParams.get("limit")).toBe("10");
        return Response.json({ traces: [{ id: "tr_1", reward: 0.2 }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/traces") {
        return Response.json({ id: "tr_2", source: "agent" });
      }
      if (req.method === "POST" && req.pathname === "/v1/traces/tr_2/promote") {
        return Response.json({ status: "promoted", traceId: "tr_2" });
      }
      // Volumes
      if (req.method === "GET" && req.pathname === "/v1/volumes") {
        expect(req.searchParams.get("limit")).toBe("20");
        return Response.json({ volumes: [{ id: "vol_1", name: "ckpts" }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/volumes") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        return Response.json({ id: "vol_2", name: "datasets" });
      }
      if (req.method === "DELETE" && req.pathname === "/v1/volumes/vol_2") {
        return Response.json({ status: "deleted", volumeId: "vol_2" });
      }
      // Templates
      if (req.method === "GET" && req.pathname === "/v1/templates") {
        return Response.json({ templates: [{ id: "secops/triage", version: "1.0.0" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/templates/secops/triage") {
        expect(req.searchParams.get("version")).toBe("1.0.0");
        return Response.json({ id: "secops/triage", version: "1.0.0" });
      }
      if (req.method === "POST" && req.pathname === "/v1/templates/secops/triage:dry-run") {
        return Response.json({ valid: true, warnings: [] });
      }
      // Hosted Apps
      if (req.method === "GET" && req.pathname === "/v1/agents/apps") {
        return Response.json({ apps: [{ slug: "triage-bot" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/agents/apps/triage-bot") {
        return Response.json({ slug: "triage-bot", status: "active" });
      }
      if (req.method === "GET" && req.pathname === "/v1/agents/apps/triage-bot/approvals") {
        return Response.json({ approvals: [{ id: "apr_1", status: "pending" }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/agents/apps/triage-bot/approvals/apr_1/decide") {
        expect(req.jsonBody).toEqual({ decision: "approve", notes: "verified" });
        return Response.json({ id: "apr_1", status: "approved", decision: "approve" });
      }
      // Compute
      if (req.method === "GET" && req.pathname === "/v1/clusters/on-demand/skus") {
        expect(req.searchParams.get("available_only")).toBe("true");
        return Response.json({ skus: [{ skuId: "h200-8x", available: true }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/clusters/on-demand") {
        return Response.json({ allocations: [{ id: "alloc_1", status: "running" }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/clusters/on-demand/launch") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        return Response.json({ id: "alloc_2", skuId: "h200-8x", status: "provisioning" });
      }
      if (req.method === "POST" && req.pathname === "/v1/clusters/on-demand/alloc_2/exec") {
        expect(req.jsonBody).toEqual({ command: "nvidia-smi", nodeIndex: 1, timeoutSeconds: 60 });
        return Response.json({ exitCode: 0, stdout: "H200" });
      }
      if (req.method === "DELETE" && req.pathname === "/v1/clusters/on-demand/alloc_2") {
        return Response.json({ id: "alloc_2", status: "terminated", terminated: true });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.pathname}` }, { status: 404 });
    });

    // Evals
    expect((await client.evals.list()).runs?.[0]?.id).toBe("ev_1");
    expect((await client.evals.run({ environmentSlug: "math-v1", modelId: "open/qwen3.8-flash" })).id).toBe("ev_2");
    expect((await client.evals.score({ prompt: "2+2", candidate: "4" })).passed).toBe(true);
    expect((await client.evals.leaderboard({ environmentSlug: "math-v1" })).entries?.length).toBe(1);

    // Traces
    expect((await client.traces.list({ source: "agent", maxReward: 0.5, limit: 10 })).traces?.[0]?.id).toBe("tr_1");
    expect((await client.traces.ingest({ source: "agent", reward: 0.2 })).id).toBe("tr_2");
    expect((await client.traces.promote("tr_2", { datasetId: "ds_1" })).status).toBe("promoted");

    // Volumes
    expect((await client.volumes.list({ limit: 20 })).volumes[0]?.id).toBe("vol_1");
    expect((await client.volumes.create({ name: "datasets", sizeGb: 500 })).id).toBe("vol_2");
    expect((await client.volumes.delete("vol_2")).status).toBe("deleted");

    // Templates
    expect((await client.templates.list()).templates?.[0]?.id).toBe("secops/triage");
    expect((await client.templates.get("/secops/triage", { version: "1.0.0" })).version).toBe("1.0.0");
    expect((await client.templates.dryRun("secops/triage", { env: "test" })).valid).toBe(true);

    // Hosted Apps
    expect((await client.apps.list()).apps?.[0]?.slug).toBe("triage-bot");
    expect((await client.apps.get("triage-bot")).status).toBe("active");
    expect((await client.apps.approvals("triage-bot")).approvals?.[0]?.id).toBe("apr_1");
    expect((await client.apps.decide("triage-bot", "apr_1", { decision: "approve", note: "verified" })).status).toBe(
      "approved",
    );

    // Compute
    expect((await client.compute.skus({ availableOnly: true })).skus[0]?.skuId).toBe("h200-8x");
    expect((await client.compute.list()).allocations[0]?.id).toBe("alloc_1");
    expect((await client.compute.launch({ skuId: "h200-8x", gpuCount: 8 })).id).toBe("alloc_2");
    expect((await client.compute.exec("alloc_2", { command: "nvidia-smi", nodeIndex: 1, timeoutSeconds: 60 })).exitCode).toBe(0);
    expect((await client.compute.terminate("alloc_2")).terminated).toBe(true);
  });

  it("supports webhooks, audit, policy (governance + routing + diff), and health (3 hosts + error states)", async () => {
    let authHealthy = true;
    const { client, tokenAudiences } = createHarness((req) => {
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/webhooks/quota") {
        return Response.json({ status: "registered", configured: true, url: "https://hooks.example.com/quota" });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/webhooks/quota") {
        expect(req.jsonBody).toEqual({ url: "https://hooks.example.com/quota" });
        return Response.json({ status: "registered", url: "https://hooks.example.com/quota" });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/webhooks/quota/test") {
        return Response.json({ status: "sent", httpStatus: 200 });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/audit/export") {
        const fmt = req.searchParams.get("format");
        if (fmt === "jsonl") {
          return new Response('{"event":"key.create"}\n', { headers: { "content-type": "application/x-ndjson" } });
        }
        return new Response("event,actor\nkey.create,usr_1\n", { headers: { "content-type": "text/csv" } });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/governance/policy") {
        return Response.json({
          requireRedaction: true,
          maxRetentionDays: 30,
          nested: { b: 2, a: 1 },
          legacyFlag: true,
        });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "PUT" && req.pathname === "/v1/governance/policy") {
        return Response.json(req.jsonBody);
      }
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/policies/routing") {
        return Response.json({ defaultTier: "flash_first" });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "PUT" && req.pathname === "/v1/policies/routing") {
        return Response.json(req.jsonBody);
      }
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/status/public") {
        return Response.json({ status: "operational", components: [{ id: "api", status: "operational" }] });
      }
      if (req.method === "GET" && req.pathname === "/health") {
        if (req.host === "auth.fwdi.ai" && !authHealthy) {
          return Response.json(
            { code: "SERVICE_UNAVAILABLE", message: "Auth unavailable", retryable: false },
            { status: 503 },
          );
        }
        return Response.json({ status: "ok", host: req.host });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.host}${req.pathname}` }, { status: 404 });
    });

    // Webhooks
    expect((await client.webhooks.status()).configured).toBe(true);
    expect((await client.webhooks.set("https://hooks.example.com/quota")).status).toBe("registered");
    expect((await client.webhooks.test()).httpStatus).toBe(200);

    // Audit
    expect(await client.audit.export()).toContain("event,actor");
    expect(await client.audit.export({ format: "jsonl" })).toContain('"event":"key.create"');
    await expect(client.audit.export({ format: "xml" as "csv" })).rejects.toThrow("Unsupported audit export format");

    // Policy
    expect((await client.policy.get()).maxRetentionDays).toBe(30);
    expect((await client.policy.get("routing")).defaultTier).toBe("flash_first");

    const diff = await client.policy.diff({
      requireRedaction: true,
      maxRetentionDays: 90,
      nested: { a: 1, b: 2 },
      newRule: "strict",
    });
    expect(diff.policy).toBe("governance");
    expect(diff.hasChanges).toBe(true);
    expect(diff.addedFields).toEqual(["newRule"]);
    expect(diff.removedFields).toEqual(["legacyFlag"]);
    expect(diff.changedFields).toEqual([{ field: "maxRetentionDays", before: 30, after: 90 }]);

    expect((await client.policy.set({ maxRetentionDays: 90 })).maxRetentionDays).toBe(90);
    expect((await client.policy.set({ defaultTier: "pro_first" }, "routing")).defaultTier).toBe("pro_first");

    // Health
    const allOk = await client.health.check();
    expect(allOk.ok).toBe(true);
    expect(allOk.api.ok).toBe(true);
    expect(allOk.grid.ok).toBe(true);
    expect(allOk.auth.ok).toBe(true);
    expect(new Set(tokenAudiences)).toEqual(
      new Set(["https://api.fwdi.ai", "https://bff.fwdi.ai", "https://auth.fwdi.ai"]),
    );

    authHealthy = false;
    const degraded = await client.health.check();
    expect(degraded.ok).toBe(false);
    expect(degraded.api.ok).toBe(true);
    expect(degraded.grid.ok).toBe(true);
    expect(degraded.auth.ok).toBe(false);
    expect(degraded.auth.statusCode).toBe(503);

    expect((await client.health.publicStatus()).status).toBe("operational");
  });

  it("propagates canonical ForwardApiError details on 403 missing scope", async () => {
    const { client } = createHarness(() =>
      Response.json(
        {
          code: "MISSING_SCOPE",
          message: "Missing required scope 'training:write'",
          requestId: "req_scope_123",
          retryable: false,
          missingScope: "training:write",
        },
        { status: 403, headers: { "X-Request-Id": "req_scope_123" } },
      ),
    );

    let caught: unknown;
    try {
      await client.training.submit({ kind: "sft", baseModel: "open/qwen3.8-flash" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ForwardApiError);
    const apiErr = caught as ForwardApiError;
    expect(apiErr.statusCode).toBe(403);
    expect(apiErr.code).toBe("MISSING_SCOPE");
    expect(apiErr.missingScope).toBe("training:write");
    expect(apiErr.requestId).toBe("req_scope_123");
  });

  it("falls back to bff /v1/agents/* on 404, routes file-backed batches to /v1/batches, deduplicates concurrent SA token exchanges, and reads kubernetes OIDC token files", async () => {
    const { client } = createHarness((req) => {
      if (req.host === "api.fwdi.ai" && req.pathname.startsWith("/v1/agent/")) {
        return Response.json({ code: "NOT_FOUND", message: "Not Found" }, { status: 404 });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/agents/estimate") {
        return Response.json({ p50_usd: 1.08, confidence: "high" });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/agents/delegate") {
        return Response.json({ run_id: "run_bff_1", status: "queued" });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/agents/runs/run_bff_1/receipt") {
        return Response.json({ run_id: "run_bff_1", total_acu: 0.4 });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/batches") {
        expect((req.jsonBody as Record<string, unknown>).input_file_id).toBe("file-abc");
        return Response.json({ id: "batch_file_1", status: "validating" });
      }
      if (req.host === "bff.fwdi.ai" && req.method === "GET" && req.pathname === "/v1/batches") {
        return Response.json({ data: [{ id: "batch_file_1", status: "validating" }] });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.host}${req.pathname}` }, { status: 404 });
    });

    const est = await client.agents.estimate({ goal: "fallback check" });
    expect((est as Record<string, unknown>).p50_usd).toBe(1.08);
    const run = await client.agents.delegate({ goal: "fallback run" });
    expect(run.run_id).toBe("run_bff_1");
    const rec = await client.agents.getReceipt("run_bff_1");
    expect(rec.total_acu).toBe(0.4);

    const fb = await client.batches.create({ input_file_id: "file-abc" });
    expect(fb.id).toBe("batch_file_1");
    const listOai = await client.batches.listOpenAI();
    expect(listOai.data?.[0]?.id).toBe("batch_file_1");

    // Single-flight deduplication on concurrent token exchanges
    let tokenCalls = 0;
    const provider = new ServiceAccountTokenProvider({
      clientId: "svc_sf",
      clientSecret: "fwsa_sf_secret_123456",
      authUrl: "https://auth.fwdi.ai",
      fetch: async () => {
        tokenCalls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return Response.json({ access_token: `tok_${tokenCalls}`, expires_in: 900 });
      },
    });
    const tokens = await Promise.all([
      provider.getToken("https://bff.fwdi.ai"),
      provider.getToken("https://bff.fwdi.ai"),
      provider.getToken("https://bff.fwdi.ai"),
    ]);
    expect(tokenCalls).toBe(1);
    expect(tokens).toEqual(["tok_1", "tok_1", "tok_1"]);

    // Kubernetes OIDC projected ServiceAccount token file read
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fwdi-k8s-sa-"));
    const tokFile = path.join(tmpDir, "token");
    fs.writeFileSync(tokFile, "eyJhbGciOiJSUzI1NiJ9.k8s.sig\n", "utf8");
    try {
      let capturedSubjectToken = "";
      const k8sProvider = new ServiceAccountTokenProvider({
        clientId: "svc_k8s",
        oidcProvider: "kubernetes",
        subjectTokenPath: tokFile,
        authUrl: "https://auth.fwdi.ai",
        fetch: async (_url, init) => {
          const parsed = JSON.parse(String(init?.body ?? "{}")) as { subject_token?: string };
          capturedSubjectToken = String(parsed.subject_token ?? "");
          return Response.json({ access_token: "tok_k8s_exchanged", expires_in: 900 });
        },
      });
      const exchanged = await k8sProvider.getToken("https://bff.fwdi.ai");
      expect(capturedSubjectToken).toBe("eyJhbGciOiJSUzI1NiJ9.k8s.sig");
      expect(exchanged).toBe("tok_k8s_exchanged");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
