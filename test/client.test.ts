import { describe, expect, it } from "vitest";
import { ForwardClient } from "../src/index.js";

describe("ForwardClient audience separation, SSE streaming, and deployments", () => {
  it("mints distinct OAuth 2.1 tokens for bff.fwdi.ai and api.fwdi.ai and streams SSE", async () => {
    const tokenRequests: Array<Record<string, unknown>> = [];
    const seenAuth: Array<[string, string | null]> = [];

    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(typeof input === "string" ? input : input.toString());
      if (url.pathname === "/v1/oauth/token") {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        tokenRequests.push(body);
        return new Response(
          JSON.stringify({ access_token: `jwt_${String(body.resource)}`, token_type: "Bearer", expires_in: 900 }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      const hdrs = new Headers(init?.headers);
      seenAuth.push([url.host, hdrs.get("authorization")]);

      if (url.pathname === "/v1/deployments") {
        return new Response(JSON.stringify({ deployments: [{ id: "dep_1", status: "running" }], hasMore: false }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === "/v1/chat/completions") {
        const sse = [
          'data: {"id":"c1","choices":[{"index":0,"delta":{"content":"Hello "}}]}\n\n',
          'data: {"id":"c1","choices":[{"index":0,"delta":{"content":"Forward"}}]}\n\n',
          "data: [DONE]\n\n",
        ].join("");
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(sse));
            controller.close();
          },
        });
        return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
      }
      return new Response(JSON.stringify({ code: "NOT_FOUND", message: "not found" }), { status: 404 });
    };

    const client = new ForwardClient({
      clientId: "svc_01ts",
      clientSecret: "fwsa_ts_secret_0123456789",
      fetch: mockFetch,
    });

    const list = await client.deployments.list({ labels: { env: "prod" } });
    expect(list.deployments[0]?.id).toBe("dep_1");

    let text = "";
    for await (const chunk of client.inference.chat.completions.stream({
      model: "open/qwen3.8-flash",
      messages: [{ role: "user", content: "hi" }],
    })) {
      text += String(chunk.choices?.[0]?.delta?.content ?? "");
    }
    expect(text).toBe("Hello Forward");

    // Second bff call reuses cached token
    await client.deployments.list();
    expect(tokenRequests.length).toBe(2);
    expect(new Set(tokenRequests.map((r) => r.resource))).toEqual(
      new Set(["https://bff.fwdi.ai", "https://api.fwdi.ai"]),
    );
    expect(seenAuth).toContainEqual(["bff.fwdi.ai", "Bearer jwt_https://bff.fwdi.ai"]);
    expect(seenAuth).toContainEqual(["api.fwdi.ai", "Bearer jwt_https://api.fwdi.ai"]);
  });
});
