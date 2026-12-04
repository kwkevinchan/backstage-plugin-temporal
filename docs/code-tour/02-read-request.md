# Code tour 2: Read request

English | [繁體中文](../zh-TW/code-tour/02-read-request.md)

- **Covered paths**:
  - `plugins/temporal-backend/src/routes/router.ts`
  - `plugins/temporal-backend/src/routes/params.ts`
  - `plugins/temporal-backend/src/routes/shared.ts`
  - `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts`
  - `plugins/temporal-backend/src/services/WorkflowQueries.ts`
  - `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts`
  - `plugins/temporal-backend/src/services/WorkflowListQueries.ts`
  - `plugins/temporal-backend/src/repositories/TemporalReadRepository.ts`
  - `plugins/temporal-backend/src/repositories/temporalCall.ts`
  - `plugins/temporal-backend/src/repositories/errors.ts`
  - `plugins/temporal-node/src/TemporalService.ts`
- **Reference commit**: `df66215`
- **Reading depth**: `structure`

## Question

How does a read request travel from the router to Temporal?

## Summary

Every read request moves downward through four backend layers: routes, access
control, query services, and repositories. The route parses and validates URL
parameters, then delegates loading to `DefaultTemporalAccessService`. Access
checks run before catalog lookups and namespace allowlist checks so denied
callers cannot probe hidden resources. `WorkflowQueries` describes the
execution once per request, caches any failure close event for reuse, and
verifies entity ownership. Every Temporal RPC runs through `callTemporal` with
an explicit deadline, metrics recording, structured logs, and fixed-text error
mapping.

## Narrative

A developer opens a workflow run from an entity's Temporal tab. The browser
sends a `GET` request carrying the namespace, Workflow ID, Run ID, and entity
reference. The backend extracts the caller's credentials and checks
`temporal.workflow.read` on that entity before reading the catalog or calling
Temporal. Next, it verifies that the namespace is allowed and calls Temporal's
`describe` API through the shared gRPC connection. After confirming that the
returned workflow belongs to the entity, the backend attaches any matching
`TemporalWorkflow` entity link and returns the workflow detail JSON.

## Diagram

![Read request flow from router to Temporal](../images/code-tour-02-read-request.excalidraw.svg)

## Step-by-step

1. **Match the HTTP route.**
   - **What**: Express matches `GET /namespaces/:namespace/workflows/:workflowId/runs/:runId` and invokes `loadRequestWorkflow`.
   - **Why**: All single-run read routes (including `/graph`, `/queries`, and `/events/:eventId/payloads`) share one entry helper so auth and validation stay uniform.
   - **Where**:
     - `plugins/temporal-backend/src/routes/router.ts#createRouter`
     - `plugins/temporal-backend/src/routes/shared.ts#loadRequestWorkflow`
2. **Authenticate and validate parameters.**
   - **What**: Extracts caller credentials, rejects invalid path IDs (`.`, `..`, empty, or over 1,000 characters), and normalizes `entityRef`.
   - **Why**: Stops malformed identifiers before any catalog or Temporal call.
   - **Where**:
     - `plugins/temporal-backend/src/routes/params.ts#workflowRunRefFromParams`
     - `plugins/temporal-backend/src/routes/params.ts#parseEntityRefParam`
3. **Check permission and load the entity context.**
   - **What**: Calls `authorizeOn(temporalWorkflowReadPermission, entityRef)` before reading the catalog and loading up to 20 related `TemporalWorkflow` entities.
   - **Why**: Denied callers receive `403` without learning whether an entity or namespace exists.
   - **Where**: `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts#DefaultTemporalAccessService`
4. **Enforce the namespace allowlist.**
   - **What**: Verifies that the requested namespace appears in `temporal.connection.namespaces`.
   - **Why**: Prevents the backend from querying namespaces outside configured scope.
   - **Where**: `plugins/temporal-backend/src/services/EntityWorkflowSources.ts#EntityWorkflowSources`
5. **Describe the workflow execution.**
   - **What**: Calls `TemporalReadRepository.describeExecution` and converts protobuf JSON to `WorkflowDetail`. For failed or continued runs, fetches and caches the close event via `keepCloseEvent`.
   - **Why**: Describes each run once per request. `WorkflowHistoryReader.readStepEvents` reuses the cached close event for `/graph` on truncated failed runs.
   - **Where**:
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#WorkflowQueries`
     - `plugins/temporal-backend/src/services/WorkflowHistoryReader.ts#keepCloseEvent`
6. **Execute the gRPC call with deadline, metrics, and error mapping.**
   - **What**: `callTemporal` acquires the lazy gRPC connection from `DefaultTemporalService`, applies `TEMPORAL_DEADLINES.read` (10 seconds), records `temporal.call.duration`, logs outcome, and maps gRPC errors to fixed HTTP errors.
   - **Why**: Prevents hanging calls and stops raw Temporal errors from leaking to browsers.
   - **Where**:
     - `plugins/temporal-backend/src/repositories/TemporalReadRepository.ts#TemporalReadRepository`
     - `plugins/temporal-backend/src/repositories/temporalCall.ts#callTemporal`
     - `plugins/temporal-backend/src/lib/deadlines.ts#TEMPORAL_DEADLINES`
     - `plugins/temporal-backend/src/lib/metrics.ts#TemporalMetrics`
     - `plugins/temporal-node/src/TemporalService.ts#DefaultTemporalService`
7. **Verify workflow ownership.**
   - **What**: Confirms the workflow belongs to the authorized entity or an ancestor up to 3 parent levels. Collapses mismatches into a uniform `404`.
   - **Why**: Prevents existence probing across teams sharing one Temporal Namespace.
   - **Where**: `plugins/temporal-backend/src/services/WorkflowQueries.ts#assertBelongs`
8. **Attach catalog links and respond.**
   - **What**: `CatalogWorkflowQueries.detail` attaches `workflowEntityRef` or `workflowTypeEntityRef` via `WorkflowTypeEntities.link` and sends JSON.
   - **Why**: Separates catalog link decoration from pure Temporal query logic.
   - **Where**:
     - `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts#CatalogWorkflowQueries`
     - `plugins/temporal-backend/src/access/WorkflowTypeEntities.ts#WorkflowTypeEntities`

## Rules

| Rule                                                                                                           | Guarding test                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Single-run endpoints describe the workflow once per request                                                    | `plugins/temporal-backend/src/describeOnce.test.ts`                                                                                          |
| Every Temporal RPC runs under `TEMPORAL_DEADLINES` with structured logging and mapped errors                   | `plugins/temporal-backend/src/repositories/temporalCall.test.ts`, `plugins/temporal-backend/src/repositories/TemporalReadRepository.test.ts` |
| gRPC errors map to fixed Backstage HTTP errors; query with no worker maps to `503`; paused query maps to `409` | `plugins/temporal-backend/src/repositories/errors.test.ts`, `plugins/temporal-backend/src/queryRoutes.test.ts`                               |
| `temporal.call.duration` and `temporal.limiter.rejected` metrics never break route execution                   | `plugins/temporal-backend/src/metrics.test.ts`                                                                                               |
| `DefaultTemporalService` caches one lazy connection, guards `close()` races, and enforces namespace allowlists | `plugins/temporal-node/src/TemporalService.test.ts`                                                                                          |
| Ownership check walks up to 3 parent workflows and collapses unauthorized mismatches to `404`                  | `plugins/temporal-backend/src/services/WorkflowQueries.test.ts`, `plugins/temporal-backend/src/access/temporalAccessService.test.ts`         |
| Overview visibility calls respect concurrency and rate-limit queue deadlines                                   | `plugins/temporal-backend/src/services/concurrencyLimit.test.ts`, `plugins/temporal-backend/src/services/overviewQueue.test.ts`              |

## Related

- [Glossary](../glossary.md)
- [Code tour 1: Package map](01-map.md)
- [Code tour 3: Operation request](03-operation-request.md)
- [Code tour 5: Security boundaries](05-security.md)
