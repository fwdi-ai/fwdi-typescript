// Execute the README examples against the published entry points with offline fixtures.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ForwardClient } from "@fwdi/sdk";

assert.equal(typeof ForwardClient, "function");
assert.equal(typeof createRequire(import.meta.url)("@fwdi/sdk").ForwardClient, "function");
const readme = readFileSync("node_modules/@fwdi/sdk/README.md", "utf8");
const examples = [...readme.matchAll(/```ts\n([\s\S]*?)\n```/g)];
assert.equal(examples.length, 3);
process.env.FWDI_CLIENT_ID = "example-client";
process.env.FWDI_CLIENT_SECRET = "fixture-secret";
process.env.ACTIONS_ID_TOKEN_REQUEST_URL = "https://oidc.example.invalid/token";
process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN = "fixture-request";
const calls = [];
globalThis.fetch = async (url, init) => {
  const { hostname, pathname } = new URL(url);
  calls.push(pathname);
  if (hostname === "oidc.example.invalid") return Response.json({ value: "fixture-oidc" });
  if (pathname === "/v1/oauth/token") {
    const body = JSON.parse(init.body);
    assert.equal(body.grant_type, process.env.FWDI_CLIENT_SECRET
      ? "client_credentials" : "urn:ietf:params:oauth:grant-type:token-exchange");
    return Response.json({ access_token: "fixture-" + body.resource, expires_in: 900 });
  }
  assert.equal(new Headers(init.headers).get("authorization"), "Bearer fixture-https://" + hostname);
  if (pathname === "/v1/deployments") return Response.json({ deployments: [], hasMore: false });
  if (pathname === "/v1/models") return Response.json({ data: [] });
  if (pathname === "/health") return Response.json({ status: "ok" });
  if (pathname === "/v1/usage") return Response.json({ totalAcu: 0 });
  if (pathname === "/v1/clusters") return Response.json({ clusters: [] });
  if (pathname === "/v1/sandboxes") return Response.json({ sandboxes: [] });
  if (pathname === "/v1/training/jobs") return Response.json({ jobs: [] });
  if (pathname === "/v1/evaluations/hosted") return Response.json({ runs: [] });
  throw new Error(`Unexpected example request: ${hostname}${pathname}`);
};
for (const [index, [, source]] of examples.entries()) {
  if (index === 1) delete process.env.FWDI_CLIENT_SECRET;
  const file = new URL(`./example-${index}.mjs`, import.meta.url);
  writeFileSync(file, source, { flag: "wx" });
  await import(file.href);
}
assert.ok(calls.includes("/v1/deployments"));
assert.ok(calls.includes("/v1/models"));
assert.ok(calls.includes("/health"));
assert.ok(calls.includes("/v1/usage"));
assert.ok(calls.includes("/v1/clusters"));
assert.ok(calls.includes("/v1/sandboxes"));
assert.ok(calls.includes("/v1/training/jobs"));
assert.ok(calls.includes("/v1/evaluations/hosted"));
console.log("Both entry points and README examples passed.");
