import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "areas/agents": "src/generated/areas/agents.ts",
    "areas/clusters": "src/generated/areas/clusters.ts",
    "areas/compute": "src/generated/areas/compute.ts",
    "areas/deployments": "src/generated/areas/deployments.ts",
    "areas/files-batch": "src/generated/areas/files_batch.ts",
    "areas/identity": "src/generated/areas/identity.ts",
    "areas/inference": "src/generated/areas/inference.ts",
    "areas/marketplace": "src/generated/areas/marketplace.ts",
    "areas/model-factory": "src/generated/areas/model_factory.ts",
    "areas/reservations": "src/generated/areas/reservations.ts",
    "areas/sandboxes": "src/generated/areas/sandboxes.ts",
    "areas/secops": "src/generated/areas/secops.ts",
    "areas/workspace": "src/generated/areas/workspace.ts",
  },
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  target: "node20",
  splitting: true,
});
