# Code tour 5: Security boundaries

English | [繁體中文](../zh-TW/code-tour/05-security.md)

- **Covered paths**:
  - `plugins/temporal-backend/src/access/`
  - `plugins/temporal-backend/src/routes/params.ts`
  - `plugins/temporal-backend/src/routes/shared.ts`
  - `plugins/temporal-backend/src/routes/unexpectedErrors.ts`
  - `plugins/temporal-backend/src/services/visibilityQuery.ts`
  - `plugins/temporal-common/src/pathSegment.ts`
  - `plugins/temporal-backend-module-zigflow/src/`
  - `plugins/temporal-backend-module-actions/src/`
  - `plugins/scaffolder-backend-module-temporal/src/`
- **Reference commit**: `df66215`
- **Reading depth**: `line-by-line`

## Question

Where can a request be stopped?

## Summary

Defense runs in ordered gates from HTTP authentication down to output
sanitization, so unauthorized callers cannot probe namespaces, catalog
entities, or hidden workflows. Feature flags (`temporal.control.enabled`,
`pauseEnabled`, `temporal.templates.enabled`, and module `allowServiceWrites`) disable write or template paths before any
handler runs. Permission checks always execute before catalog reads, namespace
allowlist checks, and custom action lookups, and conditional visibility rules
fail closed on syntax tricks. Ownership checks return HTTP 404 for unauthorized
or missing workflows, while Zigflow guards file and URL reads with allowlists,
`O_NOFOLLOW`, and YAML limits. Finally, every backend error passes through
fixed-message mappers and an unexpected-error handler so Temporal internals
never leak.

## Narrative

An unauthorized user tries to open another team's workflow by guessing its
Workflow ID and Run ID. First, Backstage authenticates the caller's credentials
and rejects malformed path segments such as `..`. If the caller cannot read the
supplied entity reference, permissions fail with HTTP 403 before any catalog
lookup or namespace allowlist check. If the caller tries opening the workflow
without an entity, the backend evaluates `temporal.workflow.list` and
`temporal.workflow.read` up front. Even when authorized on their own entity, the
ownership check finds another team's workflow and returns HTTP 404 like a
missing run.

## Diagram

![Ordered security gates where a request can be stopped](../images/code-tour-05-security.excalidraw.svg)

## Step-by-step

1. **Authenticate caller and check route feature flags.**
   - **What**: `httpAuth.credentials(req)` verifies Backstage credentials. Control routes do not mount when `temporal.control.enabled` is `false`, and Pause routes mount only when `pauseEnabled` is `true`. `TemporalTemplate` ingestion stays off unless `temporal.templates.enabled` is `true`. Templates with `spec.scaffolderExecution: in-process` emit no hidden templates and run through `temporalScaffolderWorkerModule` (`allowedActions` defaults to empty, verified by `blockHash`, `workflowType`, `namespace`, and parameter schema). For deprecated `external-task` templates, deployers call `restrictInternalTemporalTemplates` or use `excludeInternalTemporalTemplatesCondition` in their Permission Policy to hide internal execution templates. Actions and Scaffolder write actions reject non-user principals with `403` unless `allowServiceWrites` is `true`.
   - **Why**: Keeps disabled capabilities completely unreachable and prevents service tokens from bypassing user permission policies by default.
   - **Where**:
     - `plugins/temporal-backend/src/plugin.ts#temporalPlugin`
     - `plugins/temporal-backend/src/access/internalTemplates.ts#restrictInternalTemporalTemplates`
     - `plugins/temporal-backend-module-scaffolder-worker/src/executeScaffolderBlock.ts#createExecuteScaffolderBlockActivity`
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
     - `plugins/scaffolder-backend-module-temporal/src/module.ts#scaffolderTemporalModule`
2. **Reject malformed path segments and query parameters.**
   - **What**: `encodePathSegment` and `isValidPathId` reject empty strings, `.`, and `..`. `isValidPathId` also rejects IDs over 1,000 characters. Zigflow's `resolveDefinitionTarget` rejects control characters, encoded `?`/`#`, backslashes, URL credentials, non-YAML extensions, and cross-repo relative escapes.
   - **Why**: Blocks path traversal and URL confusion before any internal lookup or upstream request.
   - **Where**:
     - `plugins/temporal-common/src/pathSegment.ts#encodePathSegment`
     - `plugins/temporal-backend/src/routes/params.ts#isValidPathId`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionTarget.ts#resolveDefinitionTarget`
3. **Evaluate permissions before catalog or namespace probing.**
   - **What**: `DefaultTemporalAccessService` runs `authorizeOn` (with entity) or evaluates `temporal.workflow.list` and `temporal.workflow.read` together (without entity) before reading the catalog or checking namespaces. For conditional `temporal.workflow.list`, `criteriaToVisibilityQuery` rejects unknown rules, non-boolean `not`, and unsafe strings via `validatePermissionVisibilityQuery`.
   - **Why**: Stops `403` vs `400`/`404` side-channel probing and prevents SQL-like visibility query injection (comments `--`, `#`, `//`, `/*`, unclosed quotes, unbalanced parentheses).
   - **Where**:
     - `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts#criteriaToVisibilityQuery`
     - `plugins/temporal-backend/src/access/rules.ts#temporalWorkflowPermissionRules`
     - `plugins/temporal-backend/src/services/visibilityQuery.ts#validatePermissionVisibilityQuery`
4. **Enforce the namespace allowlist.**
   - **What**: `EntityWorkflowSources.checkNamespace` rejects namespaces absent from `temporal.connection.namespaces` with HTTP 400.
   - **Why**: Confines backend Temporal calls to explicitly approved namespaces.
   - **Where**: `plugins/temporal-backend/src/services/EntityWorkflowSources.ts#EntityWorkflowSources`
5. **Verify entity ownership and dual-entity operation permissions.**
   - **What**: `WorkflowQueries.assertBelongs` confirms the run matches the authorized entity (walking up to 3 parent workflows) and turns mismatches into a uniform `404`. Operations call `authorizeOnWorkflow` to check `entityRef`, `matchedEntityRef` and the entity the workflow records, and re-verify search-attribute entity links when opened without `?entityRef=`.
   - **Why**: Prevents cross-team workflow enumeration and privilege escalation through `dependsOn` links or spoofed search attributes.
   - **Where**:
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#assertBelongs`
     - `plugins/temporal-backend/src/routes/shared.ts#authorizeOnWorkflow`
6. **Sandbox Zigflow definition reads (URL, filesystem, YAML).**
   - **What**: `DefinitionReader` enforces `temporal.definitions.allow` (`compileAllowRule`), rate/concurrency limits, and byte caps. Local reads (`readFileLimited`) verify `realpath` containment, open with `O_NOFOLLOW`, and compare post-open `lstat`/`realpath` device and inode. `parseDefinition` bounds YAML aliases (20), depth (64), and expansion ratio (4), returning only the error for invalid definitions.
   - **Why**: Prevents SSRF, symlink races, YAML bombs, and arbitrary file disclosure.
   - **Where**:
     - `plugins/temporal-backend-module-zigflow/src/service/definition.ts#DefinitionReader`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionAllow.ts#compileAllowRule`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionFile.ts#readFileLimited`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts#parseDefinition`
7. **Sanitize errors, payloads, and External Storage outputs.**
   - **What**: `errors.ts` replaces Temporal gRPC text with `TEMPORAL_ERROR_MESSAGES`, and `unexpectedErrorHandler` maps unhandled 5xx errors to `'Internal server error'`. `payloads.ts` strips raw bytes from undecodable payloads in graph responses. Raw envelopes appear only on authorized `/events/:eventId/payloads` reads and in the `raw` field of Query and Update results. Browser-side `TemporalCodecClient` decodes them without backend keys. `storageReference.ts` exposes S3 location metadata without fetching S3.
   - **Why**: Keeps server internals, mTLS details, decryption keys, and storage credentials out of backend responses and logs.
   - **Where**:
     - `plugins/temporal-backend/src/lib/errorMessages.ts#TEMPORAL_ERROR_MESSAGES`
     - `plugins/temporal-backend/src/routes/unexpectedErrors.ts#unexpectedErrorHandler`
     - `plugins/temporal-backend/src/lib/payloads.ts#describeUndecodable`
     - `plugins/temporal-backend/src/lib/storageReference.ts#parseStorageReference`

## Rules

| Rule                                                                                                                             | Guarding test                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Permission checks run before catalog, namespace, and custom action lookups; dual-entity checks run on operations                 | `plugins/temporal-backend/src/access/temporalAccessService.test.ts`, `plugins/temporal-backend/src/controls.test.ts`                                                                                                                   |
| Unauthorized workflows collapse to uniform `404`; operations without `entityRef` re-verify linked entities                       | `plugins/temporal-backend/src/access/withoutEntityRef.test.ts`, `plugins/temporal-backend/src/operationsWithoutEntityRef.test.ts`                                                                                                      |
| Conditional list rules fail closed on `not`, unknown rules, comments, unclosed quotes, and unbalanced parentheses                | `plugins/temporal-backend/src/access/workflowConditions.test.ts`, `plugins/temporal-backend/src/conditionalPermissions.test.ts`, `plugins/temporal-backend/src/services/visibilityQuery.test.ts`                                       |
| Empty, `.`, and `..` path segments are rejected in common builders and backend route params                                      | `plugins/temporal-common/src/paths.test.ts`, `plugins/temporal-backend/src/routes/params.test.ts`                                                                                                                                      |
| Actions and Scaffolder modules block non-user write calls when `allowServiceWrites` is `false`; internal templates stay hidden   | `plugins/temporal-backend-module-actions/src/actions.test.ts`, `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`, `plugins/temporal-backend/src/access/internalTemplates.test.ts`                                       |
| Zigflow enforces permission, URL allowlist, encoded `?`/`#` rejection, `O_NOFOLLOW` symlink checks, YAML limits, and rate limits | `plugins/temporal-backend-module-zigflow/src/router.test.ts`, `plugins/temporal-backend-module-zigflow/src/service/definition.test.ts`, `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.rangeError.test.ts`        |
| Fixed error messages, `unexpectedErrorHandler`, undecodable payload masking, and S3 reference-only parsing hold                  | `plugins/temporal-backend/src/repositories/errors.test.ts`, `plugins/temporal-backend/src/failureVisibility.test.ts`, `plugins/temporal-backend/src/lib/payloads.test.ts`, `plugins/temporal-backend/src/lib/storageReference.test.ts` |

## Related

- [Glossary](../glossary.md)
- [Code tour 2: Read request](02-read-request.md)
- [Code tour 3: Operation request](03-operation-request.md)
- [Code tour 9: Optional modules](09-modules.md)
