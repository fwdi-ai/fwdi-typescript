import { describe, expect, it } from "vitest";
import { ForwardClient } from "../src/index.js";

describe("Dedicated AI Clusters validation, attestation, healthChecks, and benchmarks SDK", () => {
  it("routes all validation, attestation, health check, and benchmark endpoints cleanly", async () => {
    const calls: Array<{ method: string; url: string }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calls.push({ method: init?.method ?? "GET", url });
      if (url.includes("/export")) {
        return new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]), {
          status: 200,
          headers: { "content-type": "application/pdf" },
        });
      }
      return new Response(JSON.stringify({ ok: true, url }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const client = new ForwardClient({
      apiKey: "fwd_test_key",
      gridBaseUrl: "https://bff.fwdi.ai",
      fetch: mockFetch,
    });

    await client.clusters.attestation("clu_1");
    await client.clusters.validation.list("clu_1");
    await client.clusters.validation.create("clu_1", {
      customer_reference: "Acme AI",
      profile: "standard",
      baseline_id: "fwdi-b200-sxm-8x-ndr-16g-v1",
    });
    await client.clusters.validation.get("clu_1", "vr_1");
    const valPdf = await client.clusters.validation.export("clu_1", "vr_1", "pdf");
    expect(new TextDecoder().decode(valPdf)).toBe("%PDF-1.4");
    await client.clusters.validation.getAttestation("clu_1", "vr_1");
    await client.clusters.validation.verifyAttestation("clu_1", "vr_1", {
      payloadType: "application/vnd.fwdi.cluster-validation-attestation+json;v=1",
      payload: "e30=",
      signatures: [],
    });
    await client.clusters.validation.handoff("clu_1", "vr_1", {
      action: "release",
      package_sha256: "a".repeat(64),
    });

    await client.clusters.healthChecks.catalog("clu_1");
    await client.clusters.healthChecks.create("clu_1", {
      checkType: "single_node_nccl",
      nodeAliases: ["node-001"],
    });
    await client.clusters.healthChecks.list("clu_1", { limit: 10 });
    await client.clusters.healthChecks.get("clu_1", "hc_1");
    await client.clusters.healthChecks.nodeOutput("clu_1", "hc_1", "node-001");
    const hcPdf = await client.clusters.healthChecks.export("clu_1", "hc_1", "pdf");
    expect(new TextDecoder().decode(hcPdf)).toBe("%PDF-1.4");
    await client.clusters.healthChecks.cancel("clu_1", "hc_1");

    await client.benchmarks.listBaselines();
    await client.benchmarks.verify({ baselineId: "fwdi-b200-sxm-8x-ndr-16g-v1", perGpu: [] });
    await client.benchmarks.createRun({ baselineId: "fwdi-b200-sxm-8x-ndr-16g-v1", perGpu: [] });
    await client.benchmarks.listRuns({ clusterId: "clu_1", limit: 5 });
    await client.benchmarks.getRun("br_1");
    await client.benchmarks.getAttestation("br_1");
    await client.benchmarks.verifyAttestation("br_1", {
      payloadType: "application/vnd.fwdi.cluster-validation-attestation+json;v=1",
      payload: "e30=",
      signatures: [],
    });

    await client.reservations.list({ status: "active", region: "us-central1", acceleratorType: "B200" });
    await client.reservations.get("cr_1");
    await client.reservations.check("cr_1", { gpuCount: 8, acceleratorType: "B200", region: "us-central1" });

    const urls = calls.map((c) => c.url);
    expect(urls.some((u) => u.endsWith("/v1/clusters/clu_1/attestation"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/v1/clusters/clu_1/validation-runs/vr_1/attestation/verify"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/v1/clusters/clu_1/health-checks/hc_1/nodes/node-001/output"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/v1/benchmarks/runs/br_1/attestation/verify"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/v1/reservations/cr_1/check"))).toBe(true);
  });
});
