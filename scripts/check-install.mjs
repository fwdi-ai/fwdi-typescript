// Execute the README examples against the published entry points with offline fixtures.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ForwardClient } from "@fwdi/sdk";

assert.equal(typeof ForwardClient, "function");
assert.equal(typeof createRequire(import.meta.url)("@fwdi/sdk").ForwardClient, "function");
const readme = readFileSync("node_modules/@fwdi/sdk/README.md", "utf8");
const examples = [...readme.matchAll(/```ts\n([\s\S]*?)\n```/g)];
assert.equal(examples.length, 2);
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
  throw new Error("Unexpected example request");
};
for (const [index, [, source]] of examples.entries()) {
  if (index === 1) delete process.env.FWDI_CLIENT_SECRET;
  const file = new URL(`./example-${index}.mjs`, import.meta.url);
  writeFileSync(file, source, { flag: "wx" });
  await import(file.href);
}
assert.deepEqual(calls, ["/v1/oauth/token", "/v1/deployments", "/v1/oauth/token", "/v1/models",
  "/token", "/v1/oauth/token", "/v1/models"]);
console.log("Both entry points and README examples passed.");
