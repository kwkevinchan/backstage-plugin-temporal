# Code tour 6: Frontend data flow

English | [繁體中文](../zh-TW/code-tour/06-frontend-data.md)

- **Covered paths**:
  - `plugins/temporal/src/alpha.tsx`
  - `plugins/temporal/src/plugin.ts`
  - `plugins/temporal/src/api/TemporalClient.ts`
  - `plugins/temporal/src/api/TemporalCodecClient.ts`
  - `plugins/temporal-react/src/api.ts`
  - `plugins/temporal/src/components/useWorkflowData.ts`
  - `plugins/temporal/src/components/useDecodedPayloads.ts`
  - `plugins/temporal/src/components/feedback.tsx`
  - `plugins/temporal/src/components/detailState.ts`
  - `plugins/temporal/src/components/listState.ts`
  - `plugins/temporal/src/components/TemporalPage.tsx`
  - `plugins/temporal/src/components/WorkflowDetailPage.tsx`
- **Reference commit**: `df66215`
- **Reading depth**: `structure`

## Question

How does a page fetch data and display errors?

## Summary

Both the New Frontend System and the Legacy Frontend System mount the same page
components over `temporalApiRef` (backed by `TemporalClient`) and
`temporalCodecApiRef` (backed by `TemporalCodecClient`). List pages keep
filter and pagination parameters in the URL query string and store opaque
Temporal page tokens in `sessionStorage`. Every backend call runs through
`TemporalClient`, which converts non-2xx responses into `ResponseError` (or a
clear missing-backend error on raw 404), while `useDecodedPayload` lazily
fetches raw event envelopes and decodes encrypted payloads directly against an
optional Codec Server in the browser. `ErrorAlert` extracts the backend's
structured message without leaking generic wrapper text, and partial failures
preserve working tabs and already-loaded data. On detail pages,
`useWorkflowData` drops stale responses via a generation counter, polls open
runs while visible, and caches unchanged graphs for 60 seconds.

## Narrative

A developer opens the Temporal page while the Temporal Server is temporarily
unreachable and the backend returns HTTP 503. On the default **Workflows** tab,
the page still lists catalog `TemporalWorkflow` entities and shows an error
banner for the failed overview counts. When the developer switches to the
**Executions** tab, the list request fails with 503 and renders `ErrorAlert`
with the backend's fixed message. After recovery, the developer opens a running
workflow and `useWorkflowData` loads details and graph sequentially. It polls
every 10 seconds while the browser tab stays visible and stops once the run
closes.

## Diagram

![Frontend data fetching, URL state, and 503 error display flow](../images/code-tour-06-frontend-data.excalidraw.svg)

## Step-by-step

1. **Mount the shared page under either frontend system.**
   - **What**: `alpha.tsx` registers `temporalApi`, `temporalCodecApi`, `temporalPage`, and `temporalWorkflowExtensionsApi` via New Frontend System blueprints. `plugin.ts` wires `temporalApiRef` and `temporalCodecApiRef` and wraps `TemporalPageWithHeader` with `withControls`. Both render `TemporalPageContent`.
   - **Why**: Both frontend architectures share identical data fetching, codec decoding, control actions, and error handling.
   - **Where**:
     - `plugins/temporal/src/alpha.tsx#TemporalControlActionBlueprint`
     - `plugins/temporal/src/plugin.ts#temporalPlugin`
     - `plugins/temporal/src/components/TemporalPage.tsx#TemporalPageContent`
2. **Resolve the tab and URL/session state.**
   - **What**: `TemporalPageContent` routes `/` to `WorkflowTypesList` (default) or `?tab=executions` (`AllWorkflowsList` + `SchedulesCard`), and detail URLs to `WorkflowDetailPage`. `useWorkflowListState` syncs validated filters to URL search params (`replace: true`) and stores opaque `nextPageToken` values in `sessionStorage`.
   - **Why**: Keeps URLs shareable and back-button friendly without exposing long opaque page tokens in links.
   - **Where**:
     - `plugins/temporal/src/components/listState.ts#useWorkflowListState`
     - `plugins/temporal/src/components/WorkflowTypesList.tsx#WorkflowTypesList`
     - `plugins/temporal/src/components/AllWorkflowsList.tsx#AllWorkflowsList`
3. **Send HTTP requests through `TemporalClient` and decode payloads via `TemporalCodecClient`.**
   - **What**: `TemporalClient` resolves the backend base URL from `discoveryApi` (`'temporal'`) and calls `fetchApi.fetch` with encoded paths from `temporal-common`. When a step or detail panel renders an undecodable payload and `temporal.codec.endpoint` is configured, `useDecodedPayload` fetches raw envelopes from `/events/:eventId/payloads`. It then sends them directly to the Codec Server `/decode` endpoint via `TemporalCodecClient`.
   - **Why**: Centralizes backend auth token injection and URL encoding while keeping Codec Server decryption keys out of the Backstage backend.
   - **Where**:
     - `plugins/temporal-react/src/api.ts#temporalApiRef`
     - `plugins/temporal-react/src/api.ts#temporalCodecApiRef`
     - `plugins/temporal/src/api/TemporalClient.ts#TemporalClient`
     - `plugins/temporal/src/api/TemporalCodecClient.ts#TemporalCodecClient`
     - `plugins/temporal/src/components/useDecodedPayloads.ts#useDecodedPayload`
4. **Classify HTTP 503 and missing-backend 404 responses.**
   - **What**: On non-2xx responses, `TemporalClient` checks `hasErrorBody` on 404 to surface `BACKEND_MISSING_MESSAGE` or `OPERATION_NOT_SERVED_MESSAGE`. For HTTP 503 and structured plugin errors (400, 403, 404, 409, 501), it throws `ResponseError.fromResponse`.
   - **Why**: Tells operators clearly when the backend plugin or control routes are unmounted versus when Temporal is down.
   - **Where**:
     - `plugins/temporal/src/api/TemporalClient.ts#BACKEND_MISSING_MESSAGE`
     - `plugins/temporal/src/api/TemporalClient.ts#OPERATION_NOT_SERVED_MESSAGE`
     - `plugins/temporal-common/src/errorBody.ts#hasErrorBody`
5. **Render errors without discarding healthy UI.**
   - **What**: `ErrorAlert` extracts the backend's structured cause message. `WorkflowTypesList` keeps catalog rows visible under the error banner, `AllWorkflowsList` renders `ErrorAlert`, and `SchedulesCard` hides on 403. `WorkflowProgress` caps row fetches at 4 concurrent requests and shows `—` on failure.
   - **Why**: Keeps degraded pages informative and avoids overwhelming the backend with row requests.
   - **Where**:
     - `plugins/temporal/src/components/feedback.tsx#ErrorAlert`
     - `plugins/temporal/src/components/WorkflowProgress.tsx#WorkflowProgress`
     - `plugins/temporal/src/components/workflowTypes/useWorkflowTypeNumbers.ts#useWorkflowTypeNumbers`
6. **Fetch detail page data with stale-response protection.**
   - **What**: `useWorkflowData` increments a generation ref on each load, fetches `getWorkflow` first, discards outdated responses, then fetches `getWorkflowGraph`. `useDetailSelection` syncs `?tab=` and linkable `?step=` via `detailState.ts`. Refresh errors preserve loaded data. Graph-only errors keep the Details tab and controls usable.
   - **Why**: Prevents out-of-order responses after rapid refreshes or run switches from overwriting newer state.
   - **Where**:
     - `plugins/temporal/src/components/WorkflowDetailPage.tsx#WorkflowDetailPage`
     - `plugins/temporal/src/components/useWorkflowData.ts#useWorkflowData`
     - `plugins/temporal/src/components/detail/useDetailSelection.ts#useDetailSelection`
     - `plugins/temporal/src/components/detailState.ts#resolveDetailTab`
7. **Auto-refresh open runs and preview control permissions.**
   - **What**: `useWorkflowData` polls every `AUTO_REFRESH_MS` (10 seconds) for `Running` and `Paused` runs while `usePageVisible` is `true`. When status, `historyLength`, and pending activities match, it reuses the cached graph for up to `GRAPH_MAX_AGE_MS` (60 seconds). Control buttons check dual entity permissions via `useControlPermission` and render `ControlErrorAlert` on failure.
   - **Why**: Saves bandwidth on background tabs and unchanged runs while showing operators why a button is disabled.
   - **Where**:
     - `plugins/temporal/src/components/useWorkflowData.ts#AUTO_REFRESH_MS`
     - `plugins/temporal/src/components/useWorkflowData.ts#GRAPH_MAX_AGE_MS`
     - `plugins/temporal/src/components/messages/shared.tsx#useControlPermission`
     - `plugins/temporal/src/components/messages/shared.tsx#ControlErrorAlert`

## Rules

| Rule                                                                                                                                                     | Guarding test                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalClient` distinguishes missing backend/control 404 from structured `ResponseError`                                                               | `plugins/temporal/src/api/TemporalClient.test.ts`, `plugins/temporal/src/components/noBackend.test.tsx`                                         |
| `TemporalCodecClient` and `useDecodedPayload` validate HTTP(S) endpoints, send Temporal namespace headers, and deduplicate lazy browser decode calls     | `plugins/temporal/src/api/TemporalCodecClient.test.ts`, `plugins/temporal/src/components/useDecodedPayloads.test.tsx`                           |
| `useWorkflowData` drops stale responses, reuses unchanged graphs within `GRAPH_MAX_AGE_MS`, pauses in hidden tabs, and polls `Running` and `Paused` only | `plugins/temporal/src/components/useWorkflowData.test.tsx`, `plugins/temporal/src/components/WorkflowDetailPage.test.tsx`                       |
| Initial load failure shows Refresh + `ErrorAlert`; refresh and graph-only failures preserve existing data and controls                                   | `plugins/temporal/src/components/EntityTemporalContent.test.tsx`, `plugins/temporal/src/components/WorkflowDetailPage.test.tsx`                 |
| URL list filters use `replace`; missing `sessionStorage` page token resets to page 1 with `LostPageNotice`                                               | `plugins/temporal/src/components/listState.test.tsx`                                                                                            |
| Detail `?tab=` / `?step=` ignores invalid/internal/ephemeral `waiting` steps; switching runs resets group views                                          | `plugins/temporal/src/components/detailState.test.tsx`                                                                                          |
| `WorkflowProgress` caps concurrent row requests at 4; `useRefreshLock` debounces for 1 second                                                            | `plugins/temporal/src/components/WorkflowProgress.test.tsx`, `plugins/temporal/src/components/useRefreshLock.test.tsx`                          |
| Control buttons check dual entity permissions and respect `temporal.control.enabled` and `pauseEnabled`                                                  | `plugins/temporal/src/control/controls.test.tsx`, `plugins/temporal/src/control/alpha.test.tsx`, `plugins/temporal/src/control/legacy.test.tsx` |
| `WorkflowTypesList` keeps catalog rows visible when overview counts fail with 503                                                                        | `plugins/temporal/src/components/WorkflowTypesList.test.tsx`, `plugins/temporal/src/components/TemporalPage.test.tsx`                           |

## Related

- [Glossary](../glossary.md)
- [Code tour 2: Read request](02-read-request.md)
- [Code tour 7: Graph layout](07-graph-layout.md)
- [Code tour 9: Optional modules](09-modules.md)
