# Code tour 8: Catalog matching

English | [繁體中文](../zh-TW/code-tour/08-catalog.md)

- **Covered paths**:
  - `plugins/temporal-backend/src/catalog/`
  - `plugins/temporal-common/src/workflowEntity.ts`
  - `plugins/temporal-common/src/temporalTemplate.ts`
  - `plugins/temporal-common/src/annotations.ts`
  - `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts`
  - `plugins/temporal-backend/src/services/EntityWorkflowSources.ts`
  - `plugins/temporal-backend/src/services/visibilityQuery.ts`
  - `plugins/temporal-backend/src/services/WorkflowQueries.ts`
  - `plugins/temporal-backend/src/access/WorkflowTypeEntities.ts`
  - `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts`
- **Reference commit**: `df66215`
- **Reading depth**: `structure`

## Question

How are workflows matched to catalog entities?

## Summary

Executions live in Temporal, not the catalog, so the plugin matches them to
entities via annotations, `TemporalWorkflow` specs, `dependsOn` relations, and
optional search attributes. During catalog ingestion,
`TemporalWorkflowEntityProcessor` validates each `TemporalWorkflow` entity
(including optional `spec.approval` definitions) and emits standard ownership
and dependency relations. When `temporal.templates.enabled` is `true`,
`TemporalTemplateEntityProcessor` also transpiles each `TemporalTemplate` into a
Scaffolder `Template`, a `TemporalWorkflow` entity, and a hidden execution
template. When a caller opens an entity, `DefaultTemporalAccessService` expands
at most 20 authorized `dependsOn` `TemporalWorkflow` entities one level deep in
the same Namespace. `EntityWorkflowSources` compiles those sources into a
Visibility query for lists and a membership check for single runs (walking up to
3 parent levels). Three distinct entity refs separate authorization
(`matchedEntityRef`), related-entity operations (`workflowEntityRef`), and
display-only links (`workflowTypeEntityRef`).

## Narrative

A service `Component` declares `spec.dependsOn: [temporalworkflow:default/order]`.
When an engineer opens the service's Temporal tab, Backstage verifies read
permission on the service and on each related `TemporalWorkflow` entity. The
backend compiles the service annotations, the related `TemporalWorkflow`
`spec.workflowType` and `spec.taskQueue`, and the optional `entityRef` search
attribute into one Visibility filter. When the engineer opens a run, the
backend confirms membership and follows child workflow parents up to 3 levels
if needed. It records the matched entity so later operations enforce
permissions on both entities.

## Diagram

![Matching Temporal workflows to Backstage catalog entities](../images/code-tour-08-catalog.excalidraw.svg)

## Step-by-step

1. **Validate `TemporalWorkflow` (and optional `TemporalTemplate`) entities on catalog ingestion.**
   - **What**: `catalogModuleTemporalWorkflowKind` registers `TemporalWorkflowEntityProcessor`, which validates `temporal.io/v1alpha1` entities (including `spec.approval`) against `temporalWorkflowEntityV1alpha1Schema` and emits bidirectional `ownedBy`, `partOf`, and `dependsOn` relations. It always registers `TemporalTemplateEntityProcessor` too. Unless `temporal.templates.enabled` is `true`, it rejects `TemporalTemplate` entities. When enabled, it validates `TemporalTemplate` entities and emits transpiled catalog entities via `transpileTemporalTemplate`.
   - **Why**: Ensures malformed `TemporalWorkflow` or `TemporalTemplate` specs fail at ingestion and integrates with Backstage's catalog graph and Scaffolder.
   - **Where**:
     - `plugins/temporal-backend/src/catalog/module.ts#catalogModuleTemporalWorkflowKind`
     - `plugins/temporal-backend/src/catalog/TemporalWorkflowEntityProcessor.ts#TemporalWorkflowEntityProcessor`
     - `plugins/temporal-backend/src/catalog/temporalWorkflowEntitySchema.ts#temporalWorkflowEntityV1alpha1Schema`
     - `plugins/temporal-backend/src/catalog/TemporalTemplateEntityProcessor.ts#TemporalTemplateEntityProcessor`
     - `plugins/temporal-common/src/temporalTemplate.ts#transpileTemporalTemplate`
2. **Authorize the entity and expand `dependsOn` one level.**
   - **What**: `DefaultTemporalAccessService.loadEntity` authorizes the caller on the primary entity and extracts `TemporalWorkflow` refs via `getDependsOnTemporalWorkflowRefs`. It caps refs at `MAX_RELATED_WORKFLOW_ENTITIES` (20), batch-authorizes each ref, and drops unauthorized ones.
   - **Why**: Bounds catalog and visibility fan-out and never leaks workflows from entities the caller cannot read.
   - **Where**:
     - `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts#MAX_RELATED_WORKFLOW_ENTITIES`
     - `plugins/temporal-common/src/annotations.ts#getDependsOnTemporalWorkflowRefs`
3. **Compile same-namespace workflow sources.**
   - **What**: `EntityWorkflowSources.filterOf` reads direct annotations (`parseTemporalAnnotations`) or `TemporalWorkflow` specs (`parseTemporalWorkflowSpec` via `getTemporalWorkflowSource`). It skips cross-namespace or invalid related entities and adds the configured `entityRef` search attribute.
   - **Why**: Temporal Visibility queries are scoped to one Namespace, so sources from other Namespaces cannot be mixed.
   - **Where**:
     - `plugins/temporal-backend/src/services/EntityWorkflowSources.ts#EntityWorkflowSources`
     - `plugins/temporal-common/src/annotations.ts#parseTemporalAnnotations`
     - `plugins/temporal-common/src/workflowEntity.ts#getTemporalWorkflowSource`
4. **Build the entity Visibility query.**
   - **What**: `buildEntityVisibilityQuery` joins the primary `(TaskQueue AND WorkflowType)` clause, each related `TemporalWorkflow` clause, and the `entityRef` clause with `OR`. It then appends status and search filters.
   - **Why**: Fetches all matching runs for a service and its workflows in one paginated Visibility call.
   - **Where**: `plugins/temporal-backend/src/services/visibilityQuery.ts#buildEntityVisibilityQuery`
5. **Verify single-run membership and walk parents.**
   - **What**: `WorkflowQueries.assertBelongs` checks `workflow.namespace === context.namespace` and evaluates `matchedWorkflowEntity` in priority order. Priority is (1) primary `entityRef` search attribute, (2) primary annotations, then (3) related `TemporalWorkflow`. Unmatched runs walk `parent` up to `MAX_PARENT_DEPTH` (3) levels before failing with `404`.
   - **Why**: Lets developers open Child Workflows launched by their service without granting namespace-wide access.
   - **Where**:
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#MAX_PARENT_DEPTH`
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#assertBelongs`
     - `plugins/temporal-backend/src/services/visibilityQuery.ts#matchedWorkflowEntity`
6. **Separate `matchedEntityRef`, `workflowEntityRef`, and `workflowTypeEntityRef`.**
   - **What**: `matchedEntityRef` drives dual-entity permission checks. `workflowEntityRef` exposes a matched related entity on API responses for frontend permission previews. `WorkflowTypeEntities.link` resolves display-only `workflowTypeEntityRef`, where exact `taskQueue` beats wildcard and ties return `undefined`.
   - **Why**: Prevents a display convenience link from ever widening authorization or guessing when two entities share a workflow type.
   - **Where**:
     - `plugins/temporal-backend/src/access/WorkflowTypeEntities.ts#WorkflowTypeEntities`
     - `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts#CatalogWorkflowQueries`
7. **Merge entity `spec.messages` with worker metadata.**
   - **What**: `CatalogWorkflowQueries.messageDefinitions` overlays `spec.messages` descriptions, JSON Schemas, and examples onto worker-reported definitions. It skips a parent `TemporalWorkflow`'s `spec.messages` on a Child Workflow of another type.
   - **Why**: Gives Signal/Update/Query dialogs accurate help text without applying a parent's schema to a child.
   - **Where**: `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts#CatalogWorkflowQueries`

## Rules

| Rule                                                                                                                                            | Guarding test                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalWorkflow` schema validation (including `spec.approval`), bidirectional catalog relations, and `TemporalTemplate` transpilation hold    | `plugins/temporal-backend/src/catalog/TemporalWorkflowEntityProcessor.test.ts`, `plugins/temporal-backend/src/catalog/TemporalTemplateEntityProcessor.test.ts`, `plugins/temporal-common/src/temporalTemplate.test.ts` |
| Annotation and spec parsing, `getTemporalWorkflowSource`, and `isTemporalAvailable` work consistently                                           | `plugins/temporal-common/src/common.test.ts`, `plugins/temporal-common/src/workflowSource.test.ts`                                                                                                                     |
| `dependsOn` expansion caps at 20 (`MAX_RELATED_WORKFLOW_ENTITIES`), stays one level deep, and drops unauthorized or cross-namespace entities    | `plugins/temporal-backend/src/plugin.test.ts`, `plugins/temporal-backend/src/access/temporalAccessService.test.ts`                                                                                                     |
| Visibility filter escaping, `matchesSource`, `matchedWorkflowEntity` priority, and schedule ownership matching hold                             | `plugins/temporal-backend/src/services/visibilityQuery.test.ts`                                                                                                                                                        |
| Child workflow parent walk stops at `MAX_PARENT_DEPTH` (3) or missing `parent.runId`                                                            | `plugins/temporal-backend/src/plugin.test.ts`                                                                                                                                                                          |
| `matchedEntityRef !== context.entityRef` triggers dual-entity authorization on operations                                                       | `plugins/temporal-backend/src/conditionalPermissions.test.ts`, `plugins/temporal-backend/src/controls.test.ts`                                                                                                         |
| `workflowTypeEntityRef` prefers exact `taskQueue`, omits ambiguous ties, and never authorizes; child runs do not inherit parent `spec.messages` | `plugins/temporal-backend/src/plugin.test.ts`, `plugins/temporal-backend/src/services/CatalogWorkflowQueries.test.ts`                                                                                                  |

## Related

- [Glossary](../glossary.md)
- [Code tour 2: Read request](02-read-request.md)
- [Code tour 5: Security boundaries](05-security.md)
- [How workflows map to the catalog](../catalog-model.md)
