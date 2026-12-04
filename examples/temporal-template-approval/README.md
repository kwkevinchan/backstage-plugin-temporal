# Hybrid `TemporalTemplate` + Approvals End-to-End Example

This directory provides a complete end-to-end example combining:

1. **[`prod-service-request.yaml`](prod-service-request.yaml)** — A single-source hybrid `kind: TemporalTemplate` YAML using unified `${{ ... }}` expressions, native Backstage Scaffolder `parameters` (`RepoUrlPicker`, `OwnerPicker`), explicit `spec.approval.approvers` (`group:default/platform-approvers`), a Zigflow `listen:` approval step followed by a `switch:` that stops the workflow on rejection, two embedded `scaffolder:` blocks (`createRepo` and `registerCatalog`), a `wait:` observation period, and `export: as:`. (`spec.approval.summaryQuery` is omitted because this minimal Zigflow workflow does not register a custom query handler; add one if your workflow exposes a matching `listen` query handler.)
2. **[`prod-service-request.zigflow.yaml`](prod-service-request.zigflow.yaml)** — The transpiled pure CNCF Serverless Workflow DSL 1.0 (`.zigflow.yaml`) executed by a Zigflow Worker and rendered in the Definition tab, including automatically injected `ApprovalPending` `true` / `false` Search Attribute upserts around `waitForApproval`.
3. **[`runScaffolderTemplate.activity.ts`](runScaffolderTemplate.activity.ts)** — Reference Temporal Worker activities for invoking hidden internal-only Scaffolder execution templates:
   - `runScaffolderTemplate`: convenience wrapper called by Zigflow `call: activity -> runScaffolderTemplate`. Because Zigflow invokes this single activity without a per-task retry policy, it wraps all failures in `ApplicationFailure.nonRetryable` so Temporal never retries `startScaffolderTask` and creates duplicate Scaffolder tasks.
   - `startScaffolderTask` + `pollScaffolderTask`: two-step primitives for custom TypeScript workflows where `startScaffolderTask` runs with `retry: { maximumAttempts: 1 }` and read-only `pollScaffolderTask` polls `GET /api/scaffolder/v2/tasks/:taskId` with Temporal activity heartbeats.
4. **[`permissionPolicy.snippet.ts`](permissionPolicy.snippet.ts)** — Reference Backstage Permission Policy denying `catalogEntityReadPermission` on hidden `internal-only` execution templates (`temporal.io/internal-execution-template: 'true'`) for regular users while allowing the Temporal Worker service principal, hiding Template 2+ from `/create` and preventing users from bypassing approval.

## Regenerating `prod-service-request.zigflow.yaml`

After editing `prod-service-request.yaml`, build `@kwkevinchan/backstage-plugin-temporal-common` (if not already built) and regenerate the `.zigflow.yaml` file from the repository root:

```bash
yarn --cwd plugins/temporal-common build
yarn transpile:temporal-template \
  examples/temporal-template-approval/prod-service-request.yaml \
  --out examples/temporal-template-approval/prod-service-request.zigflow.yaml
```

To verify that the committed `.zigflow.yaml` matches the transpiler output without modifying files:

```bash
yarn check:examples:temporal-template
```
