# Code tour 10: Tests and CI

English | [繁體中文](../zh-TW/code-tour/10-tests-and-ci.md)

- **Covered paths**:
  - `.github/workflows/ci.yml`
  - `yarn.config.cjs`
  - `.dependency-cruiser.cjs`
  - `scripts/check-boundaries.mjs`
  - `scripts/check-code-tour-refs.mjs`
  - `scripts/pin-backstage-release.mjs`
  - `scripts/event-group-graphs.mjs`
  - `plugins/temporal-backend/src/schema/openapi.test.ts`
  - `plugins/temporal-backend/src/schema/openapiReconciliation.test.ts`
  - `plugins/temporal-backend/src/__testUtils__/openapi.ts`
  - `playwright.config.ts`
  - `e2e-tests/`
- **Reference commit**: `df66215`
- **Reading depth**: `structure`

## Question

What gets checked on a pull request?

## Summary

Pull requests run local git hooks and GitHub Actions CI starting with
**Boundaries and secrets** and **Detect changes** (`changes`). For docs-only
changes (`docs/**`, root `*.md`, `plugins/*/README.md`), **Verify (Backstage
1.56)** runs only formatting and documentation reference checks while **Smoke
(app)** and **Smoke (app-next)** are skipped (`run_smoke=false`, which also
applies when only `release.yml` or `.changeset/` change). For any code or config change,
**Verify** checks dependency constraints, release pinning, schemas, formatting,
docs refs, test graphs, OpenAPI, TypeScript, API reports, ESLint, layer rules,
Jest tests, builds, and `TemporalTemplate` example transpilation. Backend route tests also validate every response against
`openapi.yaml` and reconcile invalid request handling between spec and Express
routers. Both Smoke jobs start real Temporal, RustFS, and Zigflow containers and
execute 9 main Playwright specs, plus `no-read-policy.test.ts` on `app` (10
specs total).

## Narrative

A contributor edits a backend file, commits it, and pushes a pull request.
Before the commit leaves the laptop, Husky hooks scan the staged diff and
commit message for local paths, tokens, and personal emails. On GitHub,
**Boundaries and secrets** and **Detect changes** start in parallel. Because a
code file changed, **Detect changes** sets `docs_only=false` and `run_smoke=true`, fanning out to
**Verify**, **Smoke (app)**, and **Smoke (app-next)**. **Verify** runs static
checks, OpenAPI reconciliation, API report diffs, layer linting, Jest tests, and
builds for all 13 packages, while both Smoke jobs start Temporal, RustFS,
Zigflow, and Playwright to test the Legacy and New Frontend System apps.

## Diagram

![Local git hooks and the four parallel GitHub Actions CI jobs](../images/code-tour-10-tests-and-ci.excalidraw.svg)

## Step-by-step

1. **Run local Husky boundary hooks.**
   - **What**: `.husky/pre-commit` runs `check-boundaries.mjs --staged` (and `gitleaks` when installed); `commit-msg` scans the commit message; `pre-push` scans `merge-base..HEAD` including GitHub noreply email checks.
   - **Why**: Catches local paths, secrets, and private names before they enter git history.
   - **Where**: `scripts/check-boundaries.mjs#RULES`
2. **Run Job 1: `Boundaries and secrets`.**
   - **What**: Runs `check-boundaries.test.mjs`, fixture sanitizer and encryption codec self-tests, `check-boundaries.mjs --tracked`, `check-boundaries.mjs --range BASE..HEAD`, and SHA-pinned `gitleaks-action`.
   - **Why**: Enforces public-repository hygiene independently of local hooks.
   - **Where**:
     - `.github/workflows/ci.yml#boundaries`
     - `scripts/check-boundaries.mjs#parseDenylist`
3. **Run Job 2 static gates: constraints, schemas, formatting, and docs refs.**
   - **What**: Runs `yarn install --immutable`, `yarn constraints` (13-package layering), `pin-backstage-release.mjs --check`, `repo fix --check --publish`, `config:check --lax`, `prettier:check`, `yarn check:docs:selftest && yarn check:docs`, and `sync:test-graphs:check`.
   - **Why**: Catches broken dependency layers, stale fixtures, formatting drift, and dead documentation `path#symbol` references early.
   - **Where**:
     - `.github/workflows/ci.yml#verify`
     - `yarn.config.cjs#constraints`
     - `scripts/check-code-tour-refs.mjs#checkDocsRefs`
4. **Run Job 2 contract gates: OpenAPI, TypeScript, API reports, and layers.**
   - **What**: Runs `yarn lint:openapi` (strict lint + validate), `yarn tsc:full`, `yarn build:api-reports:only --ci` across all 13 packages, `repo lint`, and `yarn lint:deps` (13 dependency-cruiser rules).
   - **Why**: Guarantees public TypeScript exports, HTTP contracts, and clean-architecture boundaries never drift silently.
   - **Where**: `.dependency-cruiser.cjs#forbidden`
5. **Run Job 2 Jest tests with live OpenAPI validation.**
   - **What**: Runs `repo test --since origin/$BASE_REF --coverage` on scoped PRs (or full `repo test --coverage` when shared fixtures or config change). Backend route tests wrap requests in `withOpenApiValidation`, while `openapi.test.ts` checks route-to-spec parity and `openapiReconciliation.test.ts` compares spec rejection against Express validation.
   - **Why**: Proves runtime responses and invalid-input behavior match `openapi.yaml` and golden layout baselines.
   - **Where**:
     - `plugins/temporal-backend/src/__testUtils__/openapi.ts#withOpenApiValidation`
     - `plugins/temporal-backend/src/schema/openapi.test.ts#routesOf`
     - `plugins/temporal-backend/src/schema/openapiReconciliation.test.ts#createSpecApp`
6. **Build all packages, check `TemporalTemplate` examples, and require a clean working tree.**
   - **What**: Runs `yarn backstage-cli repo build --all`, verifies committed `TemporalTemplate` examples via `yarn check:examples:temporal-template`, and fails if `git status --porcelain` is non-empty.
   - **Why**: Confirms every publishable package builds cleanly and example templates stay synced without leaving uncommitted generated files.
   - **Where**: `.github/workflows/ci.yml#verify`
7. **Run Jobs 3 and 4: `Smoke (app)` and `Smoke (app-next)`.**
   - **What**: Starts SHA-256-verified Temporal CLI `1.10.1` (3 search attributes), a RustFS S3 container, Zigflow `0.18.0-core`, and `example-worker`. Runs 9 main Playwright specs on both Legacy and New Frontend System apps. On `app`, runs the 10th spec (`e2e-tests/no-read-policy.test.ts`) under `TEMPORAL_E2E_POLICY=no-read`.
   - **Why**: Proves real end-to-end integration against Temporal, External Storage, Zigflow, and strict deny policies.
   - **Where**:
     - `.github/workflows/ci.yml#e2e`
     - `playwright.config.ts#default`

## Rules

| Rule                                                                                                 | Guarding test                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| No local paths, secrets, private registries, or non-noreply emails enter the repository              | `scripts/check-boundaries.mjs` + `scripts/check-boundaries.test.mjs`, CI `Boundaries and secrets`                                               |
| Published package dependency layers and `@temporalio/client`-only policy hold across all 13 packages | `yarn.config.cjs#constraints` (`yarn constraints`)                                                                                              |
| 13 internal architectural layer rules hold across backend, frontend, and Zigflow                     | `.dependency-cruiser.cjs` (`yarn lint:deps`)                                                                                                    |
| Every glossary and code tour `path#symbol` reference and relative link resolves                      | `scripts/check-code-tour-refs.mjs` + `scripts/check-code-tour-refs.test.mjs` (`yarn check:docs`)                                                |
| `openapi.yaml` matches all mounted routes 1:1, validates responses, and agrees on invalid inputs     | `yarn lint:openapi`, `plugins/temporal-backend/src/schema/openapi.test.ts`, `plugins/temporal-backend/src/schema/openapiReconciliation.test.ts` |
| Exported `@public` and `@alpha` APIs match committed `report*.api.md` for all 13 packages            | `yarn build:api-reports:only --ci`                                                                                                              |
| Recorded frontend `testGraphs/` stay synced with backend `buildWorkflowGraph`                        | `yarn sync:test-graphs:check` (`scripts/event-group-graphs.mjs`)                                                                                |
| Unframed LR and Zigflow TB coordinates match committed layout baselines                              | `plugins/temporal/src/components/graph/eventGroups.test.ts`, `plugins/temporal-module-zigflow/src/components/definition/definition.test.ts`     |
| All 10 permissions in `temporal-common` match `test-fixtures/permissions.json`                       | `plugins/temporal-common/src/permissions.test.ts`                                                                                               |
| End-to-end flows and `no-read` policy pass on both Legacy (`app`) and New (`app-next`) frontends     | `e2e-tests/*.test.ts`, `e2e-tests/no-read-policy.test.ts`, CI `Smoke (app)` and `Smoke (app-next)`                                              |

## Related

- [Glossary](../glossary.md)
- [Code tour 1: Package map](01-map.md)
- [Code tour 5: Security boundaries](05-security.md)
- [`CONTRIBUTING.md`](../../CONTRIBUTING.md)
