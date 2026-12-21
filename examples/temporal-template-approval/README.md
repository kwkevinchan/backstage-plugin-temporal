# Hybrid `TemporalTemplate` + Approvals End-to-End Example

> **Recommended mode (`spec.scaffolderExecution: in-process`):** Install `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`, set `spec.scaffolderExecution: in-process` and `spec.activityTaskQueue` on your `TemporalTemplate`, and configure `temporal.scaffolderWorker.enabled: true` with an explicit `allowedActions` allowlist. In-process execution runs each `scaffolder:` block directly inside the Backstage backend via the `executeScaffolderBlock` activity, emits no hidden execution templates, and requires no external `runScaffolderTemplate` worker, `backend.auth.externalAccess` static token, or custom Permission Policy. See [`plugins/temporal-backend-module-scaffolder-worker/README.md`](../../plugins/temporal-backend-module-scaffolder-worker/README.md).
>
> The external worker (`runScaffolderTemplate.activity.ts`) and hidden-template Permission Policy snippet (`permissionPolicy.snippet.ts`) below document the deprecated default `external-task` mode kept for backward compatibility.

This directory provides an end-to-end example combining:

1. **[`prod-service-request.yaml`](prod-service-request.yaml)** — A single-source hybrid `kind: TemporalTemplate` YAML using unified `${{ ... }}` expressions, native Backstage Scaffolder `parameters` (`RepoUrlPicker`, `OwnerPicker`), explicit `spec.approval.approvers` (`group:default/platform-approvers`), a Zigflow `listen:` approval step followed by a `switch:` that stops the workflow on rejection, two embedded `scaffolder:` blocks (`createRepo` and `registerCatalog`), a `wait:` observation period, and `export: as:`. (`spec.approval.summaryQuery` is omitted because this minimal Zigflow workflow does not register a custom query handler; add one if your workflow exposes a matching `listen` query handler.) Add `scaffolderExecution: in-process` under `spec:` to migrate it to the in-process scaffolder worker.
2. **[`prod-service-request.zigflow.yaml`](prod-service-request.zigflow.yaml)** — The transpiled pure CNCF Serverless Workflow DSL 1.0 (`.zigflow.yaml`) executed by a Zigflow Worker and rendered in the Definition tab, including automatically injected `ApprovalPending` `true` / `false` Search Attribute upserts around `waitForApproval`.
3. **[`runScaffolderTemplate.activity.ts`](runScaffolderTemplate.activity.ts)** _(deprecated `external-task` mode)_ — Reference external Temporal Worker activities for invoking hidden `internal-only` Scaffolder execution templates via `POST /api/scaffolder/v2/tasks`:
   - `runScaffolderTemplate`: convenience wrapper called by Zigflow `call: activity -> runScaffolderTemplate`. Because Zigflow invokes this single activity without a per-task retry policy, it wraps all failures in `ApplicationFailure.nonRetryable` so Temporal never retries `startScaffolderTask` and creates duplicate Scaffolder tasks.
   - `startScaffolderTask` + `pollScaffolderTask`: two-step primitives for custom TypeScript workflows where `startScaffolderTask` runs with `retry: { maximumAttempts: 1 }` and read-only `pollScaffolderTask` polls `GET /api/scaffolder/v2/tasks/:taskId` with Temporal activity heartbeats.
4. **[`permissionPolicy.snippet.ts`](permissionPolicy.snippet.ts)** _(deprecated `external-task` mode)_ — Reference Backstage Permission Policy denying `catalogEntityReadPermission` on hidden `internal-only` execution templates (`temporal.io/internal-execution-template: 'true'`) for regular users while allowing the Temporal Worker service principal, hiding Template 2+ from `/create` and preventing users from bypassing approval.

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
