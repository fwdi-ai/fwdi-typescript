// Run alongside a clean install of the candidate tarball, never the source tree.
import assert from "node:assert/strict";
import { ForwardApiError, ForwardClient } from "@fwdi/sdk";

const TEST_API_BASE_URL = "https://api.test.fwdi.ai";
const TEST_GRID_BASE_URL = "https://bff.test.fwdi.ai";
const CANONICAL_TEST_AUTH_URL = "https://auth.test.fwdi.ai";
const ALLOWED_TEST_AUTH_URLS = [CANONICAL_TEST_AUTH_URL, "https://auth.test.forlex.ai"];

const clientId = process.env.FWDI_TEST_CLIENT_ID?.trim();
const authUrl = process.env.FWDI_TEST_AUTH_URL?.trim() || CANONICAL_TEST_AUTH_URL;
const requireAllScopes = process.env.FWDI_TEST_REQUIRE_ALL_SCOPES === "1";

assert.ok(clientId, "Set the TEST service account ID");
assert.ok(
  ALLOWED_TEST_AUTH_URLS.includes(authUrl),
  "Only the canonical TEST issuer (https://auth.test.fwdi.ai) or its legacy migration alias is permitted",
);
assert.ok(
  process.env.ACTIONS_ID_TOKEN_REQUEST_URL && process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,
  "GitHub Actions OIDC is required",
);
assert.ok(
  !process.env.FWDI_CLIENT_SECRET &&
    !process.env.FORWARD_CLIENT_SECRET &&
    !process.env.FWDI_API_KEY &&
    !process.env.FORWARD_API_KEY &&
    !process.env.FORLEX_API_KEY &&
    !process.env.FWDI_GRID_TOKEN &&
    !process.env.FORWARD_GRID_TOKEN,
  "Static credentials are not allowed for TEST qualification",
);

// Unauthenticated client for /health probes so authTransport never requests an OIDC token for authUrl.
const publicClient = new ForwardClient({
  authUrl,
  baseUrl: TEST_API_BASE_URL,
  gridBaseUrl: TEST_GRID_BASE_URL,
  maxAttempts: 2,
});

const client = new ForwardClient({
  clientId,
  authUrl,
  baseUrl: TEST_API_BASE_URL,
  gridBaseUrl: TEST_GRID_BASE_URL,
  oidcProvider: "github_actions",
  maxAttempts: 2,
});

function assertResidencyHeaders(transport) {
  const headers = transport.lastResidencyHeaders;
  assert.ok(headers && typeof headers === "object");
  assert.ok(
    headers.executionRegion === null ||
      (typeof headers.executionRegion === "string" && headers.executionRegion.trim().length > 0),
  );
  assert.ok(
    headers.residencyMode === null ||
      (typeof headers.residencyMode === "string" && headers.residencyMode.trim().length > 0),
  );
}

let passedChecks = 0;
let scopeGatedChecks = 0;

async function runRequiredCheck(label, fn) {
  await fn();
  passedChecks += 1;
  console.log(`TEST ${label}: passed`);
}

async function runScopedCheck(label, requiredScope, fn) {
  try {
    await fn();
    passedChecks += 1;
    console.log(`TEST ${label}: passed`);
  } catch (error) {
    if (
      !requireAllScopes &&
      error instanceof ForwardApiError &&
      error.statusCode === 403 &&
      error.code === "MISSING_SCOPE"
    ) {
      scopeGatedChecks += 1;
      console.log(`TEST ${label}: scope-gated (403 MISSING_SCOPE for ${requiredScope} verified)`);
      return;
    }
    throw error;
  }
}

try {
  // Core health, public catalog, and always-required OIDC endpoints across both TEST audiences.
  await runRequiredCheck("health", async () => {
    const health = await publicClient.health.check();
    assert.equal(health.ok, true);
    assert.equal(health.api.ok, true);
    assert.equal(health.grid.ok, true);
    assert.equal(health.auth.ok, true);
  });

  await runRequiredCheck("status/public", async () => {
    const status = await client.health.publicStatus();
    assert.ok(typeof status.status === "string" && status.status.length > 0);
    assert.ok(Array.isArray(status.components));
  });

  await runRequiredCheck("models", async () => {
    const models = await client.inference.models.list();
    assert.ok(Array.isArray(models.data));
    assertResidencyHeaders(client.apiTransport);
  });

  await runRequiredCheck("deployments", async () => {
    const page = await client.deployments.list({ limit: 1 });
    assert.ok(Array.isArray(page.deployments) && page.deployments.length <= 1);
    assertResidencyHeaders(client.gridTransport);
  });

  await runRequiredCheck("compute/skus", async () => {
    const res = await client.compute.skus();
    assert.ok(Array.isArray(res.skus));
  });

  await runRequiredCheck("clusters/catalog", async () => {
    const res = await client.ops.workspace.getPublicClusterCatalog();
    assert.ok(Array.isArray(res.catalog));
    assert.ok(Array.isArray(res.regions));
  });

  await runRequiredCheck("yield/listings", async () => {
    const res = await client.marketplace.listListings();
    assert.ok(Array.isArray(res.listings));
  });

  await runRequiredCheck("sandboxes/capabilities", async () => {
    const res = await client.sandboxes.capabilities();
    assert.ok(res && typeof res === "object" && typeof res.runtimeEnabled === "boolean");
  });

  // Expanded read-only control-plane parity checks matching the Python and Rust SDK gates.
  await runScopedCheck("templates", "templates:read", async () => {
    const res = await client.templates.list();
    assert.ok(Array.isArray(res.templates));
  });

  await runScopedCheck("clusters", "clusters:read", async () => {
    const res = await client.clusters.list();
    assert.ok(Array.isArray(res.clusters));
  });

  await runScopedCheck("clusters/storage-availability", "clusters:read", async () => {
    const res = await client.ops.clusters.getClusterStorageAvailability();
    assert.ok(Array.isArray(res.regionalCells));
  });

  await runScopedCheck("volumes", "volumes:read", async () => {
    const res = await client.volumes.list();
    assert.ok(Array.isArray(res.volumes));
  });

  await runScopedCheck("environments", "evaluations:read", async () => {
    const res = await client.ops.modelFactory.listEnvironments();
    assert.ok(Array.isArray(res.environments));
  });

  await runScopedCheck("training/jobs", "training:read", async () => {
    const res = await client.training.list();
    assert.ok(Array.isArray(res.jobs));
  });

  await runScopedCheck("training/artifacts", "training:read", async () => {
    const res = await client.ops.modelFactory.listArtifacts();
    assert.ok(Array.isArray(res.artifacts));
  });

  await runScopedCheck("evaluations/hosted", "evaluations:read", async () => {
    const res = await client.evals.list();
    assert.ok(Array.isArray(res.runs));
  });

  await runScopedCheck("traces", "traces:read", async () => {
    const res = await client.traces.list({ limit: 1 });
    assert.ok(Array.isArray(res.traces));
  });

  await runScopedCheck("architect/workspace", "agent:read", async () => {
    const res = await client.ops.agents.getArchitectWorkspace();
    assert.ok(Array.isArray(res.plans));
  });

  await runScopedCheck("reimaginer/workspace", "agent:read", async () => {
    const res = await client.ops.agents.getReimaginerWorkspace();
    assert.ok(Array.isArray(res.engagements));
  });

  console.log(`TEST live parity passed (${passedChecks} passed, ${scopeGatedChecks} scope-gated).`);
} catch (error) {
  // A failed response may carry tenant data. Do not log response bodies or headers.
  console.error("TEST qualification failed", Number(error?.statusCode) || "network or schema error");
  process.exitCode = 1;
}
