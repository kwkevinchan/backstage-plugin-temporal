# @kwkevinchan/backstage-plugin-temporal-module-approvals

## 0.2.1

### Patch Changes

- Updated dependencies
  - @kwkevinchan/backstage-plugin-temporal@0.2.1
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.1
  - @kwkevinchan/backstage-plugin-temporal-react@0.2.1

## 0.2.0

### Minor Changes

- a591323: Add explicit approver references (`spec.approval.approvers`, `temporal.searchAttributes.approvers`, `WorkflowStartRequest.approvers`, and `WorkflowSummary.approvers`) for inbox filtering and display on `/temporal-approvals`'s **Awaiting my approval** tab (never using `TemporalWorkflow.spec.owner` as approvers), and automatically inject `ApprovalPending` `true`/`false` Search Attribute upserts around approval `listen` tasks in `transpileTemporalTemplate`.
- 619beac: Add `@kwkevinchan/backstage-plugin-temporal-module-approvals` optional frontend module:

  - Standalone `/temporal-approvals` sidebar page with namespace switcher, All pending / Awaiting my approval / Initiated by me filters, search, and one catalog request plus one list request per distinct approval search attribute (no per-workflow requests). A search attribute that cannot be listed is reported as a warning while the other results still show.
  - Lazy-loaded `ApprovalDrawer` loading `spec.approval.summaryQuery` (or workflow start input), supporting browser-side Temporal Codec Server decoding via `@kwkevinchan/backstage-plugin-temporal/ui`, and submitting Approve/Reject signals or updates with `spec.approval.*.args` merging and `userField` attribution.
  - Lightweight `TemporalPendingApprovalsCard` for Home or entity overview pages.
  - Supports both New Frontend System (`./alpha`) and Legacy Frontend System (`.`).

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [32f92bb]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.2.0
  - @kwkevinchan/backstage-plugin-temporal@0.2.0

## 0.1.0

Initial package scaffolding.
