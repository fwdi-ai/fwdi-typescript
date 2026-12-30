import { describe, expect, it } from "vitest";
import { ForwardClient, resolveRegionalEndpoints } from "../src/client.js";
import { CliExitCode, ForwardApiError } from "../src/errors.js";
import {
  EXECUTION_REGION_HEADER,
  RESIDENCY_MODE_HEADER,
  SDK_USER_AGENT,
  TARGET_REGION_HEADER,
} from "../src/transport.js";

describe("ENG-11160 regional residency routing & ENG-10324 SDK User-Agent", () => {
  it("routes EU-home profiles to eu.api.fwdi.ai / eu.bff.fwdi.ai and sends fwdi-sdk-typescript User-Agent", async () => {
    const captured: Array<{ url: string; headers: Record<string, string> }> = [];
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      captured.push({
        url: String(input),
        headers: (init?.headers ?? {}) as Record<string, string>,
      });
      return new Response(JSON.stringify({ object: "list", data: [{ id: "nemotron-3.5-lightning" }] }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          [EXECUTION_REGION_HEADER]: "europe-west4",
          [RESIDENCY_MODE_HEADER]: "strict",
        },
      });
    };

    const client = new ForwardClient({
      apiKey: "fwk_ts_residency_test_1234",
      homeRegion: "europe-west4",
      fetch: mockFetch,
    });
    expect(client.baseUrl).toBe("https://eu.api.fwdi.ai");
    expect(client.gridBaseUrl).toBe("https://eu.bff.fwdi.ai");
    expect(client.targetRegion).toBeUndefined();

    await client.ops.inference.listModels();
    expect(captured[0]!.url).toBe("https://eu.bff.fwdi.ai/v1/models");
    expect(captured[0]!.headers["User-Agent"]).toBe(SDK_USER_AGENT);
    expect(captured[0]!.headers[TARGET_REGION_HEADER]).toBeUndefined();
    expect(client.gridTransport.lastResidencyHeaders).toEqual({
      executionRegion: "europe-west4",
      residencyMode: "strict",
    });

    // Explicit targetRegion overrides ingress & sets X-Fwdi-Target-Region
    const usOverride = new ForwardClient({
      apiKey: "fwk_ts_residency_test_1234",
      homeRegion: "europe-west4",
      targetRegion: "us-central1",
      fetch: mockFetch,
    });
    expect(usOverride.baseUrl).toBe("https://us.api.fwdi.ai");
    expect(usOverride.gridBaseUrl).toBe("https://us.bff.fwdi.ai");
    await usOverride.ops.inference.listModels();
    expect(captured[1]!.url).toBe("https://us.bff.fwdi.ai/v1/models");
    expect(captured[1]!.headers[TARGET_REGION_HEADER]).toBe("us-central1");

    // placementZone: "global" preserves EU home ingress while sending X-Fwdi-Target-Region: global
    const globalClient = new ForwardClient({
      apiKey: "fwk_ts_residency_test_1234",
      homeRegion: "europe-west4",
      placementZone: "global",
      fetch: mockFetch,
    });
    expect(globalClient.baseUrl).toBe("https://eu.api.fwdi.ai");
    expect(globalClient.targetRegion).toBe("global");
  });

  it("maps HTTP 421 Misdirected Request to RESIDENCY_MISDIRECTED and CliExitCode.ENTITLEMENT", async () => {
    const mockFetch = async (): Promise<Response> =>
      new Response(JSON.stringify({ message: "Strict EU residency blocks us-central1 execution" }), {
        status: 421,
        headers: { "Content-Type": "application/json" },
      });

    const client = new ForwardClient({
      apiKey: "fwk_ts_residency_test_1234",
      targetRegion: "us-central1",
      fetch: mockFetch,
    });

    await expect(client.ops.inference.listModels()).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof ForwardApiError &&
        err.statusCode === 421 &&
        err.code === "RESIDENCY_MISDIRECTED" &&
        err.cliExitCode === CliExitCode.ENTITLEMENT
      );
    });

    expect(resolveRegionalEndpoints("br")).toEqual({
      apiBaseUrl: "https://br.api.fwdi.ai",
      gridBaseUrl: "https://br.bff.fwdi.ai",
    });
    expect(resolveRegionalEndpoints("apac-test")).toEqual({
      apiBaseUrl: "https://apac.api.test.fwdi.ai",
      gridBaseUrl: "https://apac.bff.test.fwdi.ai",
    });
  });
});
