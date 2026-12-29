# Working in `fwdi-ai/fwdi-typescript`

Standalone Apache-2.0 repository for the official zero-runtime-dependency **Forward Intelligence TypeScript SDK** (`@fwdi/sdk`), published to npm with Sigstore provenance.

## Repository Topology & Contract Alignment

- **Umbrella superproject:** Mounted at `sdks/typescript` (`branch = .`) in `fwdi-ai/workspace`. Keep `test` and `main` aligned with superproject gitlinks.
- **Public contract source:** `fwdi-ai/fwdi-openapi` (`public/v1/*`, `partner/v1/*`, `conformance/v1/suite.json`). All types, endpoints, retry/idempotency rules, cursor pagination, and error envelopes must stay aligned with the published OpenAPI v1 contract and pass 100% of `conformance/v1/suite.json`.
- **Canonical hosts:** `https://api.fwdi.ai` (inference/data plane), `https://bff.fwdi.ai` (control plane), and `https://auth.fwdi.ai` (OAuth 2.1 & service accounts).
- **Public OSS hygiene:** Never commit internal issue IDs, customer identifiers, private infrastructure hostnames, or credentials.

## Branch & Promotion Policy

- Feature PRs target `test` (`--base test`).
- Release PRs promote accepted `test` commits to `main` (`--base main`), then tag `vX.Y.Z` to trigger `release.yml` (isolated tarball check, live TEST qualification, and npm OIDC publish).

## Planning & Estimation

- Anchor all plans and sequencing to **milestones** and their hierarchy (Initiative → Project → Milestone → Parent issue → Sub-issue) — never calendar days or weeks.

## Local Quality Gate

```bash
npm ci --ignore-scripts
npm run verify
npm pack --ignore-scripts
bash scripts/check-install.sh
```
