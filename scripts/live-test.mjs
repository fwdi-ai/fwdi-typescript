// Run alongside a clean install of the candidate tarball, never the source tree.
import assert from "node:assert/strict";
import { ForwardClient } from "@fwdi/sdk";

const CANONICAL_TEST_AUTH_URL = "https://auth.test.fwdi.ai";
const ALLOWED_TEST_AUTH_URLS = [CANONICAL_TEST_AUTH_URL, "https://auth.test.forlex.ai"];
const clientId = process.env.FWDI_TEST_CLIENT_ID?.trim();
const authUrl = process.env.FWDI_TEST_AUTH_URL?.trim() || CANONICAL_TEST_AUTH_URL;
assert.ok(clientId, "Set the TEST service account ID");
assert.ok(ALLOWED_TEST_AUTH_URLS.includes(authUrl),
  "Only the canonical TEST issuer (https://auth.test.fwdi.ai) or its legacy migration alias is permitted");
assert.ok(process.env.ACTIONS_ID_TOKEN_REQUEST_URL && process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,
  "GitHub Actions OIDC is required");
assert.ok(!process.env.FWDI_CLIENT_SECRET && !process.env.FWDI_API_KEY && !process.env.FORWARD_API_KEY,
  "Static credentials are not allowed for release qualification");

const client = new ForwardClient({
  clientId,
  authUrl,
  baseUrl: "https://api.test.fwdi.ai",
  gridBaseUrl: "https://bff.test.fwdi.ai",
  oidcProvider: "github_actions",
  maxAttempts: 2,
});

try {
  const models = await client.inference.models.list();
  assert.ok(Array.isArray(models.data));
  const page = await client.deployments.list({ limit: 1 });
  assert.ok(Array.isArray(page.deployments) && page.deployments.length <= 1);
  console.log("TEST model discovery and deployment listing passed.");
} catch (error) {
  // A failed response may carry tenant data. Do not log response bodies or headers.
  console.error("TEST qualification failed", Number(error?.statusCode) || "network or schema error");
  process.exitCode = 1;
}
