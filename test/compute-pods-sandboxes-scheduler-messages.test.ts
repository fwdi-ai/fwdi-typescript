import { describe, expect, it } from "vitest";
import {
  ForwardClient,
  isValidCidr,
  validateCidrAllowlist,
  type FetchLike,
} from "../src/index.js";

interface RecordedRequest {
  method: string;
  host: string;
  pathname: string;
  searchParams: URLSearchParams;
  headers: Headers;
  jsonBody?: unknown;
}

function createHarness(handler: (req: RecordedRequest) => Response | Promise<Response>) {
  const requests: RecordedRequest[] = [];
  const tokenAudiences: string[] = [];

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
      jsonBody,
    };
    requests.push(rec);
    return handler(rec);
  };

  const client = new ForwardClient({
    clientId: "svc_launchpad_01",
    clientSecret: "fwsa_test_secret_0123456789",
    orgId: "org_test",
    fetch: mockFetch,
    sleep: async () => {},
  });

  return { client, requests, tokenAudiences };
}

describe("CIDR allowlist fail-closed validation", () => {
  it("accepts valid IPv4 and IPv6 CIDRs and rejects malformed entries", () => {
    for (const ok of [
      "203.0.113.7/32",
      "198.51.100.0/24",
      "192.0.2.10/32",
      "2001:db8::1/128",
      "2001:db8::/32",
      "::1/128",
      "2001:db8:0:0:0:0:0:1/128",
      "::ffff:203.0.113.7/128",
    ]) {
      expect(isValidCidr(ok), `expected valid CIDR: ${ok}`).toBe(true);
    }

    for (const bad of [
      "",
      "   ",
      "203.0.113.7",
      "203.0.113.7/33",
      "203.0.113.7/08",
      "203.0.113.7/32/24",
      "010.0.0.1/32",
      "999.0.0.1/32",
      "2001:db8::1/129",
      "2001:db8:::1/128",
      ":2001:db8::1/128",
      "2001:db8::1:/128",
      "1:2:3:4:5:6:7:8:9/128",
      "not-a-cidr/24",
    ]) {
      expect(isValidCidr(bad), `expected invalid CIDR: ${bad}`).toBe(false);
    }

    expect(
      validateCidrAllowlist(
        [" 203.0.113.7/32 ", "203.0.113.7/32", "2001:db8::1/128"],
        "sshAllowedCidrs",
        true,
      ),
    ).toEqual(["203.0.113.7/32", "2001:db8::1/128"]);

    expect(() => validateCidrAllowlist([], "sshAllowedCidrs", true)).toThrow(/fail-closed/i);
    const overLimit = Array.from({ length: 65 }, (_, i) => `192.0.2.${i}/32`);
    expect(() => validateCidrAllowlist(overLimit, "allowedCidrs", true)).toThrow(/at most 64/i);
  });
});

describe("Launchpad Compute Pods, Scheduler, Sandbox parity, and Serverless Messages", () => {
  it("enforces fail-closed CIDR allowlists client-side before making any HTTP call", async () => {
    const { client, requests } = createHarness(() => Response.json({ ok: true }));

    await expect(
      client.computePods.create({
        name: "bad-ssh",
        image: "alpine:3.20",
        sshEnabled: true,
      }),
    ).rejects.toThrow(/sshAllowedCidrs/i);

    await expect(
      client.computePods.create({
        name: "bad-ssh-key",
        image: "alpine:3.20",
        sshPublicKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey user@example.com",
      }),
    ).rejects.toThrow(/sshAllowedCidrs/i);

    await expect(
      client.computePods.create({
        name: "bad-ssh-cidr",
        image: "alpine:3.20",
        sshEnabled: true,
        sshAllowedCidrs: ["203.0.113.7"],
      }),
    ).rejects.toThrow(/Invalid CIDR/i);

    await expect(
      client.computePods.create({
        name: "bad-tcp",
        image: "alpine:3.20",
        ports: [{ containerPort: 5432, protocol: "tcp" }],
      }),
    ).rejects.toThrow(/ports\[5432\]\.allowedCidrs/i);

    await expect(
      client.computePods.createTunnel("pod_1", {
        targetPort: 5432,
        protocol: "tcp",
      }),
    ).rejects.toThrow(/allowedCidrs/i);

    await expect(
      client.computePods.sshToken("pod_1", { allowedCidrs: ["bad-cidr"] }),
    ).rejects.toThrow(/Invalid CIDR/i);

    await expect(
      client.sandboxes.sshToken("sbx_1", { allowedCidrs: [] }),
    ).rejects.toThrow(/allowedCidrs/i);

    expect(requests.length).toBe(0);
  });

  it("supports full client.computePods lifecycle on bff.fwdi.ai", async () => {
    const { client, tokenAudiences } = createHarness((req) => {
      expect(req.host).toBe("bff.fwdi.ai");
      expect(req.headers.get("authorization")).toBe("Bearer tok_https://bff.fwdi.ai");

      if (req.method === "GET" && req.pathname === "/v1/compute/availability") {
        expect(req.searchParams.get("computeKind")).toBe("gpu");
        expect(req.searchParams.get("capacityType")).toBe("spot");
        expect(req.searchParams.get("cloud")).toBe("gcp");
        expect(req.searchParams.get("residency")).toBe("eu_gdpr");
        expect(req.searchParams.get("sku")).toBe("l4");
        expect(req.searchParams.get("availableOnly")).toBe("true");
        return Response.json({
          offers: [
            {
              offerId: "off_1",
              cloud: "gcp",
              region: "europe-west4",
              residency: "eu_gdpr",
              sku: "l4",
              availabilityState: "available",
              quotedHourlyRateUsd: 0.42,
              priceQuoteToken: "qt_123",
            },
          ],
        });
      }
      if (req.method === "POST" && req.pathname === "/v1/compute/pods") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        const body = req.jsonBody as Record<string, unknown>;
        expect(body.interruptionPolicy).toBe("terminate");
        expect(body.command).toBeUndefined();
        expect(body.sshAllowedCidrs).toEqual(["203.0.113.7/32"]);
        return Response.json({ id: "cpod_1", name: body.name, image: body.image, status: "running" });
      }
      if (req.method === "GET" && req.pathname === "/v1/compute/pods") {
        expect(req.searchParams.get("status")).toBe("running");
        expect(req.searchParams.get("computeKind")).toBe("gpu");
        expect(req.searchParams.get("capacityType")).toBe("spot");
        expect(req.searchParams.get("cloud")).toBe("gcp");
        expect(req.searchParams.get("region")).toBe("europe-west4");
        expect(req.searchParams.get("limit")).toBe("10");
        return Response.json({ pods: [{ id: "cpod_1", name: "gpu-dev", image: "pytorch:2.4", status: "running" }] });
      }
      if (req.method === "GET" && req.pathname === "/v1/compute/pods/cpod%2F1") {
        return Response.json({ id: "cpod/1", name: "gpu-dev", image: "pytorch:2.4", status: "running" });
      }
      if (req.method === "POST" && req.pathname === "/v1/compute/pods/cpod_1/exec") {
        expect(req.jsonBody).toEqual({
          command: ["nvidia-smi"],
          workdir: "/app",
          timeoutSeconds: 45,
          env: { CUDA_VISIBLE_DEVICES: "0" },
        });
        return Response.json({ podId: "cpod_1", exitCode: 0, stdout: "L4" });
      }
      if (req.method === "GET" && req.pathname === "/v1/compute/pods/cpod_1/logs") {
        expect(req.searchParams.get("tailLines")).toBe("150");
        expect(req.searchParams.get("sinceSeconds")).toBe("300");
        expect(req.searchParams.get("timestamps")).toBe("true");
        return Response.json({
          podId: "cpod_1",
          container: "workload",
          logs: "2026-12-29T12:00:00Z ready\n",
          tailLines: 150,
          truncated: false,
          fetchedAt: "2026-12-29T12:00:01Z",
        });
      }
      if (req.method === "GET" && req.pathname === "/v1/compute/pods/cpod_1/ports") {
        return Response.json({
          podId: "cpod_1",
          ports: [{ containerPort: 8000, protocol: "http", status: "active" }],
        });
      }
      if (req.method === "POST" && req.pathname === "/v1/compute/pods/cpod_1/ssh-token") {
        expect(req.jsonBody).toEqual({ allowedCidrs: ["203.0.113.7/32"], ttlSeconds: 300 });
        return Response.json({
          podId: "cpod_1",
          sshHost: "ssh.eu-west4.fwdi.ai",
          sshPort: 22011,
          username: "root",
          sshCommand: "ssh -p 22011 root@ssh.eu-west4.fwdi.ai",
          expiresAt: "2026-12-29T12:05:00Z",
        });
      }
      if (req.method === "GET" && req.pathname === "/v1/compute/pods/cpod_1/tunnels") {
        return Response.json({ tunnels: [{ id: "ptun_1", targetPort: 8000, status: "active" }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/compute/pods/cpod_1/tunnels") {
        expect(req.jsonBody).toEqual({
          targetPort: 5432,
          protocol: "tcp",
          allowedCidrs: ["198.51.100.0/24"],
        });
        return Response.json({
          id: "ptun_2",
          podId: "cpod_1",
          targetPort: 5432,
          protocol: "tcp",
          allowedCidrs: ["198.51.100.0/24"],
          status: "active",
        });
      }
      if (req.method === "DELETE" && req.pathname === "/v1/compute/pods/cpod_1") {
        return Response.json({ id: "cpod_1", name: "gpu-dev", image: "pytorch:2.4", status: "terminated" });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.method} ${req.pathname}` }, { status: 404 });
    });

    const avail = await client.computePods.availability({
      computeKind: "gpu",
      capacityType: "spot",
      cloud: "gcp",
      residency: "eu_gdpr",
      sku: "l4",
      availableOnly: true,
    });
    expect(avail.offers?.[0]?.offerId).toBe("off_1");

    const created = await client.computePods.create({
      name: "gpu-dev",
      image: "pytorch/pytorch:2.4",
      computeKind: "gpu",
      skuId: "l4",
      gpuCount: 1,
      sshEnabled: true,
      sshAllowedCidrs: ["203.0.113.7/32"],
      ports: [
        { containerPort: 8000, protocol: "http", requireAuth: true },
        { containerPort: 5432, protocol: "tcp", allowedCidrs: ["2001:db8::1/128"] },
      ],
    });
    expect(created.id).toBe("cpod_1");

    const listed = await client.computePods.list({
      status: "running",
      computeKind: "gpu",
      capacityType: "spot",
      cloud: "gcp",
      region: "europe-west4",
      limit: 10,
    });
    expect(listed.pods[0]?.id).toBe("cpod_1");

    expect((await client.computePods.get("cpod/1")).id).toBe("cpod/1");
    expect(
      (
        await client.computePods.exec("cpod_1", {
          command: ["nvidia-smi"],
          workdir: "/app",
          timeoutSeconds: 45,
          env: { CUDA_VISIBLE_DEVICES: "0" },
        })
      ).stdout,
    ).toBe("L4");

    const logs = await client.computePods.logs("cpod_1", {
      tailLines: 150,
      sinceSeconds: 300,
      timestamps: true,
    });
    expect(logs.logs).toContain("ready");

    expect((await client.computePods.ports("cpod_1")).ports?.[0]?.containerPort).toBe(8000);
    expect(
      (await client.computePods.sshToken("cpod_1", { allowedCidrs: ["203.0.113.7/32"], ttlSeconds: 300 })).sshPort,
    ).toBe(22011);
    expect((await client.computePods.listTunnels("cpod_1")).tunnels[0]?.id).toBe("ptun_1");
    expect(
      (
        await client.computePods.createTunnel("cpod_1", {
          targetPort: 5432,
          protocol: "tcp",
          allowedCidrs: ["198.51.100.0/24"],
        })
      ).id,
    ).toBe("ptun_2");
    expect((await client.computePods.delete("cpod_1")).status).toBe("terminated");
    expect(tokenAudiences).toEqual(["https://bff.fwdi.ai"]);
  });

  it("supports client.scheduler, client.sandboxes parity, and client.inference.messages.create with audience separation", async () => {
    const { client, tokenAudiences } = createHarness((req) => {
      if (req.host === "api.fwdi.ai" && req.method === "POST" && req.pathname === "/v1/messages") {
        expect(req.headers.get("authorization")).toBe("Bearer tok_https://api.fwdi.ai");
        expect(req.jsonBody).toEqual({
          model: "open/qwen3.8-flash",
          max_tokens: 256,
          messages: [{ role: "user", content: "Summarize" }],
          stream: false,
        });
        return Response.json({
          id: "msg_1",
          type: "message",
          role: "assistant",
          model: "open/qwen3.8-flash",
          content: [{ type: "text", text: "Done." }],
          usage: { input_tokens: 5, output_tokens: 2 },
        });
      }

      expect(req.host).toBe("bff.fwdi.ai");
      expect(req.headers.get("authorization")).toBe("Bearer tok_https://bff.fwdi.ai");

      if (req.method === "POST" && req.pathname === "/v1/scheduler/quote") {
        expect((req.jsonBody as Record<string, unknown>).sku_id).toBe("h100");
        return Response.json({
          quote_id: "q_1",
          placed: true,
          placement_zone: "eu",
          applied_objective: "fastest_start",
        });
      }
      if (req.method === "GET" && req.pathname === "/v1/compute/availability") {
        expect(req.searchParams.get("sku_id")).toBe("h100");
        expect(req.searchParams.get("placement_zone")).toBe("eu");
        expect(req.searchParams.get("regions")).toBe("europe-west4,eu-north-1");
        expect(req.searchParams.get("objective")).toBe("fastest_start");
        expect(req.searchParams.get("allow_spot")).toBe("true");
        expect(req.searchParams.get("max_rtt_ms")).toBe("30");
        return Response.json({
          sku_id: "h100",
          placement_zone: "eu",
          reserves_hardware: false,
          available: true,
        });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_1/pause") {
        return Response.json({ id: "sbx_1", status: "paused" });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_1/resume") {
        return Response.json({ id: "sbx_1", status: "running" });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_1/checkpoint") {
        return Response.json({ id: "sbx_1", status: "running", checkpoints: ["ckpt_1"] });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_1/upgrade-openshell") {
        expect(req.jsonBody).toEqual({ targetTier: "dedicated_openshell_n4a" });
        return Response.json({ id: "sbx_1", runtimeTier: "dedicated_openshell_n4a" });
      }
      if (req.method === "GET" && req.pathname === "/v1/sandboxes/networks") {
        return Response.json({ networks: [{ id: "snet_1", name: "mesh" }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/networks") {
        expect(req.headers.get("idempotency-key")).toBeTruthy();
        expect(req.jsonBody).toEqual({
          name: "mesh",
          rules: [{ sourceTag: "web", targetTag: "db", port: 5432, protocol: "tcp" }],
        });
        return Response.json({ id: "snet_2", name: "mesh" });
      }
      if (req.method === "GET" && req.pathname === "/v1/sandboxes/sbx_1/tunnels") {
        return Response.json({ tunnels: [{ id: "stun_1", targetPort: 3000, status: "active" }] });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_1/tunnels") {
        expect(req.jsonBody).toEqual({ targetPort: 3000, requireAuth: true });
        return Response.json({ id: "stun_2", targetPort: 3000, httpsUrl: "https://stun_2.tunnels.fwdi.ai" });
      }
      if (req.method === "POST" && req.pathname === "/v1/sandboxes/sbx_1/ssh-token") {
        expect(req.jsonBody).toEqual({ allowedCidrs: ["203.0.113.7/32"], ttlSeconds: 600 });
        return Response.json({
          sandboxId: "sbx_1",
          sshHost: "ssh.us-central1.fwdi.ai",
          sshPort: 22100,
          sshCommand: "ssh -p 22100 root@ssh.us-central1.fwdi.ai",
        });
      }
      if (req.method === "GET" && req.pathname === "/v1/sandboxes/capabilities") {
        return Response.json({ criuMemorySnapshotsEnabled: true, egressProxyEnabled: true });
      }
      return Response.json({ code: "NOT_FOUND", message: `Unhandled ${req.host}${req.pathname}` }, { status: 404 });
    });

    // Serverless Messages API
    const msg = await client.inference.messages.create({
      model: "open/qwen3.8-flash",
      max_tokens: 256,
      messages: [{ role: "user", content: "Summarize" }],
    });
    expect(msg.id).toBe("msg_1");
    expect(msg.content[0]?.text).toBe("Done.");

    // Scheduler
    const quote = await client.scheduler.quote({
      sku_id: "h100",
      placement: { zone: "eu", cloud: "gcp" },
      objective: "fastest_start",
    });
    expect(quote.placed).toBe(true);

    const schedAvail = await client.scheduler.availability({
      skuId: "h100",
      zone: "eu",
      regions: ["europe-west4", "eu-north-1"],
      objective: "fastest_start",
      allowSpot: true,
      maxRttMs: 30,
    });
    expect(schedAvail.available).toBe(true);

    // Sandbox parity
    expect((await client.sandboxes.pause("sbx_1")).status).toBe("paused");
    expect((await client.sandboxes.resume("sbx_1")).status).toBe("running");
    expect((await client.sandboxes.checkpoint("sbx_1")).checkpoints).toEqual(["ckpt_1"]);
    expect(
      (await client.sandboxes.upgradeOpenShell("sbx_1", { targetTier: "dedicated_openshell_n4a" })).runtimeTier,
    ).toBe("dedicated_openshell_n4a");
    expect((await client.sandboxes.listNetworks()).networks[0]?.id).toBe("snet_1");
    expect(
      (
        await client.sandboxes.createNetwork({
          name: "mesh",
          rules: [{ sourceTag: "web", targetTag: "db", port: 5432, protocol: "tcp" }],
        })
      ).id,
    ).toBe("snet_2");
    expect((await client.sandboxes.listTunnels("sbx_1")).tunnels[0]?.id).toBe("stun_1");
    expect((await client.sandboxes.createTunnel("sbx_1", { targetPort: 3000 })).id).toBe("stun_2");
    expect(
      (await client.sandboxes.sshToken("sbx_1", { allowedCidrs: ["203.0.113.7/32"], ttlSeconds: 600 })).sshPort,
    ).toBe(22100);
    expect((await client.sandboxes.capabilities()).egressProxyEnabled).toBe(true);

    expect(new Set(tokenAudiences)).toEqual(new Set(["https://api.fwdi.ai", "https://bff.fwdi.ai"]));
  });
});
