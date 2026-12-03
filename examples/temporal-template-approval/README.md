# Hybrid `TemporalTemplate` + Approvals End-to-End Example

This directory provides a complete end-to-end example combining:

1. **[`prod-service-request.yaml`](prod-service-request.yaml)** — A single-source hybrid `kind: TemporalTemplate` YAML using unified `${{ ... }}` expressions, native Backstage Scaffolder `parameters` (`RepoUrlPicker`, `OwnerPicker`), a Zigflow `listen:` approval step, two embedded `scaffolder:` blocks (`createRepo` and `registerCatalog`), a `wait:` observation period, and `export: as:`.
2. **[`prod-service-request.zigflow.yaml`](prod-service-request.zigflow.yaml)** — The transpiled pure CNCF Serverless Workflow DSL 1.0 (`.zigflow.yaml`) executed by a Zigflow Worker and rendered in the Definition tab.
3. **[`runScaffolderTemplate.activity.ts`](runScaffolderTemplate.activity.ts)** — Reference Temporal Worker activities implementing the two-step execution pattern:
   - `startScaffolderTask`: `POST /api/scaffolder/v2/tasks` configured with `retry: { maximumAttempts: 1 }` so network timeouts never create duplicate tasks.
   - `pollScaffolderTask`: read-only `GET /api/scaffolder/v2/tasks/:taskId` polling loop with Temporal activity heartbeats, returning `task.output` for downstream `export: as:` steps.
4. **[`permissionPolicy.snippet.ts`](permissionPolicy.snippet.ts)** — Reference Backstage Permission Policy locking hidden `internal-only` execution templates (`temporal.io/internal-execution-template: 'true'`) to the Temporal Worker service principal so regular users cannot bypass approval.
