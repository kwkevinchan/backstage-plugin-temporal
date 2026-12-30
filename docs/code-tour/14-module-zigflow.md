# Code tour 14: Zigflow modules

English | [繁體中文](../zh-TW/code-tour/14-module-zigflow.md)

- **Covered paths**:
  - `plugins/temporal-backend-module-zigflow/src/module.ts`
  - `plugins/temporal-backend-module-zigflow/src/router.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definition.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definitionTarget.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definitionAllow.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definitionFile.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts`
  - `plugins/temporal-module-zigflow/src/plugin.ts`
  - `plugins/temporal-module-zigflow/src/alpha.tsx`
  - `plugins/temporal-module-zigflow/src/components/definition/`
- **Reference commit**: `5284fd2`
- **Reading depth**: `line-by-line`

## Question

How do the Zigflow backend and frontend modules read YAML definitions safely, render a flow graph, and overlay live run state?

## Summary

The Zigflow modules add a **Definition** tab for Serverless Workflow YAML definitions without coupling to `temporal-backend` internals.

- **Sandboxed backend route**: `temporalModuleZigflow` mounts `GET /entities/:kind/:namespace/:name/definition` on `pluginId: 'temporal'` and authorizes via `temporalAccessServiceRef`.
- **Target & filesystem defense**: `resolveDefinitionTarget` and `compileAllowRule` match `temporal.definitions.allow` on `http(s)` URLs only and disable `file:` locations by default (`readFileLocations: false`). `readFileLimited` blocks symlink races (`O_NOFOLLOW`) and path traversal.
- **Bounded YAML parsing**: `parseDefinition` enforces alias (`20`), depth (`64`), and expansion (`4x`) limits, and `DefinitionReader.read` returns only the error when the file is not a valid definition.
- **Graph & live overlay**: `DefinitionContent` turns tasks into a top-to-bottom graph with `temporal/ui` and colors steps from the selected Temporal run.

## Narrative

An engineer opens the **Definition** tab on a `TemporalWorkflow` entity that points to a Serverless Workflow YAML file. The frontend calls `GET /api/temporal/entities/.../definition`. The Zigflow backend verifies `temporal.workflow.read` via `temporalAccessServiceRef` and validates the target in `resolveDefinitionTarget` (matching `temporal.definitions.allow` on `http(s)` URLs only and requiring `readFileLocations: true` for `file:` locations). It reads URLs under concurrency, rate, cache, and byte limits, or reads local files under byte and symlink checks. It then parses the YAML safely. On the browser, `buildDefinitionGraph` lays out the tasks top-to-bottom and `overlayRun` colors each task with status from the selected execution.

## Diagram

![Zigflow backend sandboxed YAML reader and frontend definition graph with live run overlay](../images/code-tour-14-module-zigflow.excalidraw.svg)

## Step-by-step

1. **Mount the definition route and authorize access.**
   - **What**: `temporalModuleZigflow` mounts `GET /entities/:kind/:namespace/:name/definition` via `createRouter` on `pluginId: 'temporal'`. It checks `temporal.workflow.read` through `temporalAccessServiceRef`.
   - **Why**: Reuses core entity authorization without importing `temporal-backend`.
   - **Where**:
     - `plugins/temporal-backend-module-zigflow/src/module.ts#temporalModuleZigflow`
     - `plugins/temporal-backend-module-zigflow/src/router.ts#createRouter`
2. **Validate the definition target and URL allow rules.**
   - **What**: `resolveDefinitionTarget` rejects control characters, encoded `?`/`#` (`%3f`/`%23`), backslashes, URL credentials, non-YAML extensions, and relative escapes across repositories. It matches `temporal.definitions.allow` (`compileAllowRule`) on `http(s)` URLs only, and rejects `file:` locations unless `temporal.definitions.readFileLocations` is `true` (default `false`).
   - **Why**: Stops SSRF, URL confusion, arbitrary disk reads, and path traversal before touching `UrlReader` or the local filesystem.
   - **Where**:
     - `plugins/temporal-backend-module-zigflow/src/service/definitionTarget.ts#resolveDefinitionTarget`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionAllow.ts#compileAllowRule`
     - `plugins/temporal-backend-module-zigflow/src/service/repoUrl.ts#parseRepoUrl`
3. **Read the definition within URL and filesystem limits.**
   - **What**: `DefinitionReader` applies concurrency (`DEFAULT_MAX_CONCURRENT_READS = 4`), rate (`DEFAULT_MAX_READS_PER_MINUTE = 120`), and cache limits to URL reads only, alongside byte caps. Local reads (when `readFileLocations` is enabled) use `readFileLimited` (`realpath` containment, `O_NOFOLLOW`, post-open device/inode verification).
   - **Why**: Prevents resource exhaustion on remote URL reads, symlink TOCTOU races, and arbitrary file disclosure.
   - **Where**:
     - `plugins/temporal-backend-module-zigflow/src/service/definition.ts#DefinitionReader`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionFile.ts#readFileLimited`
4. **Parse YAML within strict resource bounds.**
   - **What**: `parseDefinition` caps YAML aliases at `MAX_ALIAS_COUNT` (20), nesting depth at 64, and expansion ratio at 4x. On invalid definitions, `DefinitionReader.read` omits raw `content` from the response.
   - **Why**: Stops YAML bombs and avoids returning unvalidated raw text.
   - **Where**:
     - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts#parseDefinition`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts#MAX_ALIAS_COUNT`
     - `plugins/temporal-backend-module-zigflow/src/service/definition.ts#DefinitionReader`
5. **Inject the transport client into the Definition tab.**
   - **What**: `EntityTemporalDefinitionContentPage` (legacy `EntityTemporalDefinitionContent` or `./alpha` `temporalDefinitionContent`) creates `DefinitionClient` and passes it as a `DefinitionSource` prop to `DefinitionContent`.
   - **Why**: Keeps UI components decoupled from HTTP transport so tests and dependency-cruiser rules stay clean.
   - **Where**:
     - `plugins/temporal-module-zigflow/src/plugin.ts#EntityTemporalDefinitionContent`
     - `plugins/temporal-module-zigflow/src/alpha.tsx#temporalDefinitionContent`
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionContentPage.tsx#EntityTemporalDefinitionContentPage`
6. **Build and lay out the definition graph.**
   - **What**: `buildDefinitionGraph` converts Serverless Workflow tasks into nodes and edges (`next`, `loop`, `error`, `jump`). `DefinitionGraph` lays them out top-to-bottom via `temporal/ui`'s `layoutSteps` and `GraphCanvas`, catching `RangeError` so `YamlView` stays usable.
   - **Why**: Reuses the core graph renderer while keeping oversized definitions readable in YAML.
   - **Where**:
     - `plugins/temporal-module-zigflow/src/components/definition/dslGraph.ts#buildDefinitionGraph`
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionGraph.tsx#DefinitionGraph`
     - `plugins/temporal-module-zigflow/src/components/definition/YamlView.tsx#YamlView`
     - `plugins/temporal/src/ui.ts#layoutSteps`
7. **Overlay live execution state onto definition tasks.**
   - **What**: `DefinitionContent` fetches recent runs and the selected run's graph via `temporalApiRef`. `taskIdentities` builds deterministic task keys (skipping ambiguous duplicates), and `overlayRun` colors each node and marks unmatched tasks `Unknown` when history is truncated.
   - **Why**: Connects static YAML definitions directly to live Temporal run progress without guessing on ambiguous task names.
   - **Where**:
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionContent.tsx#DefinitionContent`
     - `plugins/temporal-module-zigflow/src/components/definition/overlay.ts#taskIdentities`
     - `plugins/temporal-module-zigflow/src/components/definition/overlay.ts#overlayRun`

## Rules

| Rule                                                                                                                     | Guarding test                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zigflow rejects `%3f`/`%23`, enforces URL allowlists, `realpath`/`O_NOFOLLOW`, rate limits, and YAML `RangeError` bounds | `plugins/temporal-backend-module-zigflow/src/service/definition.test.ts`, `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.rangeError.test.ts`, `plugins/temporal-backend-module-zigflow/src/router.test.ts` |
| `DefinitionGraph` catches `RangeError` from `layoutSteps` and TB coordinates match `definitionLayoutBaseline`            | `plugins/temporal-module-zigflow/src/components/definition/DefinitionGraph.test.tsx`, `plugins/temporal-module-zigflow/src/components/definition/definition.test.ts`                                                            |
| Zigflow UI components receive `DefinitionSource` as a prop rather than creating a client                                 | `.dependency-cruiser.cjs` (`yarn lint:deps`), `plugins/temporal-module-zigflow/src/components/definition/DefinitionContent.test.tsx`                                                                                            |
| New Frontend System entry point registers `entity-content:temporal/definition`                                           | `plugins/temporal-module-zigflow/src/alpha.test.tsx`                                                                                                                                                                            |

## Related

- [Glossary](../glossary.md)
- [Code tour 9: Optional modules overview](09-modules.md)
- [Code tour 5: Security boundaries](05-security.md)
- [Code tour 7: Graph layout](07-graph-layout.md)
- [Task 15: View YAML workflow definitions](../user-guide/15-view-yaml-definition.md)
