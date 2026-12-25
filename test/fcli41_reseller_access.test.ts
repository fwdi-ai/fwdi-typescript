import { describe, expect, it } from "vitest";
import { CliExitCode, ForwardApiError, ForwardClient } from "../src/index.js";

describe("FCLI-41d cross-company cluster operations & ownerOrgId disambiguation", () => {
  it("forwards ownerOrgId on connection-info, acting-for headers, action-authority, requests, and maintenance windows", async () => {
    const calls: Array<{ method: string; url: string; headers: Record<string, string>; body: unknown }> = [];
    const client = new ForwardClient({
      apiKey: "fwk_test_ts_123456",
      baseUrl: "https://api.test.fwdi.ai",
      gridBaseUrl: "https://bff.test.fwdi.ai",
      orgId: "org_reseller_ho",
      fetch: async (input, init) => {
        const url = String(input);
        const method = String(init?.method ?? "GET").toUpperCase();
        const rawHeaders = (init?.headers ?? {}) as Record<string, string>;
        const headers: Record<string, string> = {};
        for (const [k, v] of Object.entries(rawHeaders)) {
          headers[k.toLowerCase()] = String(v);
        }
        const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
        calls.push({ method, url, headers, body });
        return new Response(
          JSON.stringify({
            ok: true,
            clusterId: "clu_shared_1",
            ownerOrgId: "org_owner_1",
            count: 1,
            clusters: [{ clusterId: "clu_shared_1", ownerOrgId: "org_owner_1" }],
            actions: [{ method: "GET", path: "/v1/clusters/{cluster_id}", authority: "approved_company" }],
            actionRequest: { requestId: "careq_1", status: "PENDING" },
            actionRequests: [{ requestId: "careq_1", status: "PENDING" }],
            maintenanceWindow: { windowId: "cmwin_1", status: "ACTIVE" },
            maintenanceWindows: [{ windowId: "cmwin_1", status: "ACTIVE" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    });

    const conn = await client.clusters.connectionInfo("clu_shared_1", { ownerOrgId: "org_owner_1" });
    expect(conn.ownerOrgId).toBe("org_owner_1");
    expect(calls[0]?.url).toContain("/v1/clusters/clu_shared_1/connection-info?ownerOrgId=org_owner_1");

    await client.clusters.shared({ assignedToMe: true });
    expect(calls[1]?.url).toContain("/v1/clusters/shared?assignedToMe=true");

    await client.clusters.actionAuthority();
    expect(calls[2]?.url).toContain("/v1/clusters/action-authority");

    client.setActingFor("org_owner_1", "careq_1");
    await client.clusters.get("clu_shared_1");
    expect(calls[3]?.headers["x-fwdi-act-for-org"]).toBe("org_owner_1");
    expect(calls[3]?.headers["x-fwdi-action-request-id"]).toBe("careq_1");
    client.setActingFor(undefined, undefined);

    const req = await client.clusters.createActionRequest("clu_shared_1", {
      ownerOrgId: "org_owner_1",
      action: "reboot",
      summary: "Reboot gpu-01",
      reason: "Clear stuck NVLink",
      machineIds: ["node-gpu-01"],
    });
    expect(req.actionRequest.requestId).toBe("careq_1");
    expect(calls[4]?.headers["x-fwdi-act-for-org"]).toBe("org_owner_1");

    await client.clusters.listActionRequests("clu_shared_1", { status: "PENDING" });
    await client.clusters.getActionRequest("clu_shared_1", "careq_1");
    await client.clusters.decideActionRequest("clu_shared_1", "careq_1", { decision: "approve" });
    await client.clusters.createMaintenanceWindow("clu_shared_1", {
      approvedOrgId: "org_reseller_ho",
      allowedActions: ["upgrade"],
      startsAt: "2026-12-25T00:00:00Z",
      endsAt: "2026-12-25T04:00:00Z",
    });
    await client.clusters.listMaintenanceWindows("clu_shared_1");
    await client.clusters.revokeMaintenanceWindow("clu_shared_1", "cmwin_1");
  });

  it("maps 409 OWNER_AGREEMENT_REQUIRED to CliExitCode.AWAITING_OWNER_AGREEMENT (20)", () => {
    const err = new ForwardApiError({
      statusCode: 409,
      code: "CONFLICT",
      message: "Owner agreement required",
      retryable: false,
      detail: { code: "OWNER_AGREEMENT_REQUIRED", message: "Owner agreement required" },
    });
    expect(err.cliExitCode).toBe(CliExitCode.AWAITING_OWNER_AGREEMENT);
    expect(err.cliExitCode).toBe(20);
  });
});
