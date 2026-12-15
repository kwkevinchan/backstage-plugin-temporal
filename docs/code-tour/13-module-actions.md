# Code tour 13: Actions Registry module

English | [繁體中文](../zh-TW/code-tour/13-module-actions.md)

- **Covered paths**:
  - `plugins/temporal-backend-module-actions/src/index.ts`
  - `plugins/temporal-backend-module-actions/src/module.ts`
  - `plugins/temporal-backend-module-actions/src/actions.ts`
  - `plugins/temporal-node/src/client.ts`
- **Reference commit**: `5284fd2`
- **Reading depth**: `line-by-line`

## Question

How does `temporal-backend-module-actions` expose Temporal actions to AI assistants and MCP clients safely?

## Summary

`temporal-backend-module-actions` registers five actions in Backstage's Actions Registry over `TemporalPluginClient`.

- **Read actions**: `list-workflows` and `get-workflow` are marked `readOnly` and work for both user and service callers.
- **Write protection**: `start-workflow`, `signal-workflow`, and `update-workflow` reject non-user principals unless `temporal.actions.allowServiceWrites` is `true`.
- **Delegated auth**: Every call exchanges caller credentials via `TemporalPluginClient` (`onBehalfOf`), so `temporal-backend` enforces permissions and writes audit logs.
- **Output sanitization**: `get-workflow` strips raw payloads and stack traces, and all five actions mask 5xx internal details.

## Narrative

An AI assistant connected through MCP calls `get-workflow` to inspect a failed run. `temporalActionsModule` validates the input, delegates the request to `/api/temporal/...` with the signed-in user's `onBehalfOf` token, and receives the run details and graph summary. Before returning data to the assistant, `actions.ts` removes payload contents and stack traces so sensitive data never enters the model context. If the assistant tries `signal-workflow` with a service token while `allowServiceWrites` is `false`, the module rejects the call before contacting `temporal-backend`.

## Diagram

![Actions Registry module write guard, TemporalPluginClient delegation, and output sanitization](../images/code-tour-13-module-actions.excalidraw.svg)

## Step-by-step

1. **Register the five actions on backend startup.**
   - **What**: `temporalActionsModule` injects `actionsRegistry` (`actionsRegistryServiceRef`), `discovery`, `auth`, `config`, and `catalog`, then calls `registerTemporalActions`.
   - **Why**: Exposes Temporal operations to Backstage AI assistants and MCP clients without importing `temporal-backend`.
   - **Where**:
     - `plugins/temporal-backend-module-actions/src/module.ts#temporalActionsModule`
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
2. **Serve read-only inspection actions.**
   - **What**: `list-workflows` requires `entityRef` and lists recent executions for that catalog entity. `get-workflow` fetches execution metadata and summarizes steps filtered by `STEP_KINDS`, `RUNNING`, and `FAILED`.
   - **Why**: Gives assistants concise workflow state without flooding the context window with raw Event History.
   - **Where**:
     - `plugins/temporal-backend-module-actions/src/actions.ts#STEP_KINDS`
     - `plugins/temporal-backend-module-actions/src/actions.ts#RUNNING`
     - `plugins/temporal-backend-module-actions/src/actions.ts#FAILED`
3. **Block non-user write calls by default.**
   - **What**: `start-workflow`, `signal-workflow`, and `update-workflow` check caller credentials and reject non-user principals unless `temporal.actions.allowServiceWrites` is `true`. Message names are capped at `MAX_MESSAGE_NAME_LENGTH` (200).
   - **Why**: Prevents unattended service tokens from mutating workflows unless an operator explicitly enables it.
   - **Where**:
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
     - `plugins/temporal-backend-module-actions/src/actions.ts#MAX_MESSAGE_NAME_LENGTH`
4. **Delegate requests via `TemporalPluginClient`.**
   - **What**: All five actions call `/api/temporal/...` with `onBehalfOf` tokens through `TemporalPluginClient`, turning unmounted control-route 404s into `CONTROL_DISABLED_MESSAGE`.
   - **Why**: Guarantees AI assistants follow the exact same permission policies, namespace allowlists, and audit trail as human users.
   - **Where**:
     - `plugins/temporal-node/src/client.ts#TemporalPluginClient`
     - `plugins/temporal-node/src/client.ts#CONTROL_DISABLED_MESSAGE`
5. **Sanitize outputs and 5xx errors.**
   - **What**: `get-workflow` omits step payloads and stack traces from the returned object. All actions preserve safe 4xx messages and replace 5xx internals with generic text. Only for a `Completed` run of a type in `temporal.actions.resultSummary.workflowTypes` does it read the result, and then it returns only a bounded `summary` and `artifacts`.
   - **Why**: Reduces prompt-injection surface and stops sensitive payloads or internal errors from leaking to external LLM providers.
   - **Where**:
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
     - `plugins/temporal-backend-module-actions/src/statusExtras.ts#summarizeResult`
6. **Tell that a run waits for approval.**
   - **What**: For a `Running` run whose `ApprovalPending` search attribute is true, `get-workflow` returns `inputRequired` and `awaited` (from `ApprovalGroups`, else the approvers of the run). It returns neither once the run has closed. For a `Running` run whose `ReauthPending` search attribute is true, it returns `reauthRequired`.
   - **Why**: Lets a caller that follows long-running workflows show who has to approve, without reading search attributes itself.
   - **Where**:
     - `plugins/temporal-backend-module-actions/src/statusExtras.ts#approvalSignalOf`

## Rules

| Rule                                                                                                                          | Guarding test                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `temporal.actions.allowServiceWrites` defaults to `false` and blocks non-user callers on `start`, `signal`, and `update`      | `plugins/temporal-backend-module-actions/src/actions.test.ts`, `plugins/temporal-backend-module-actions/src/module.test.ts`                                                                              |
| `get-workflow` strips payloads and stack traces from step summaries                                                           | `plugins/temporal-backend-module-actions/src/actions.test.ts`, `plugins/temporal-backend-module-actions/src/actions.backend.test.ts`                                                                     |
| `get-workflow` reads no result unless the workflow type is allowed, and returns only a bounded `summary` and safe `artifacts` | `plugins/temporal-backend-module-actions/src/statusExtras.test.ts`, `plugins/temporal-backend-module-actions/src/actions.test.ts`, `plugins/temporal-backend-module-actions/src/actions.backend.test.ts` |
| `inputRequired` and `awaited` appear only while a running run waits for approval                                              | `plugins/temporal-backend-module-actions/src/statusExtras.test.ts`, `plugins/temporal-backend-module-actions/src/actions.backend.test.ts`                                                                |
| 5xx errors are masked while 4xx validation and disabled-control errors stay clear                                             | `plugins/temporal-backend-module-actions/src/actions.test.ts`                                                                                                                                            |
| All actions delegate caller identity to `/api/temporal/...` through `TemporalPluginClient`                                    | `plugins/temporal-backend-module-actions/src/actions.backend.test.ts`                                                                                                                                    |

## Related

- [Glossary](../glossary.md)
- [Code tour 9: Optional modules overview](09-modules.md)
- [Code tour 5: Security boundaries](05-security.md)
- [Task 04: Install optional modules](../user-guide/04-install-optional-modules.md)
