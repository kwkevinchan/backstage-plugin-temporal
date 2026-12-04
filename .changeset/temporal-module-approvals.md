---
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
---

Add `@kwkevinchan/backstage-plugin-temporal-module-approvals` optional frontend module:

- Standalone `/temporal-approvals` sidebar page with namespace switcher, All pending / Awaiting my approval / Initiated by me filters, search, and one catalog request plus one list request per distinct approval search attribute (no per-workflow requests). A search attribute that cannot be listed is reported as a warning while the other results still show.
- Lazy-loaded `ApprovalDrawer` loading `spec.approval.summaryQuery` (or workflow start input), supporting browser-side Temporal Codec Server decoding via `@kwkevinchan/backstage-plugin-temporal/ui`, and submitting Approve/Reject signals or updates with `spec.approval.*.args` merging and `userField` attribution.
- Lightweight `TemporalPendingApprovalsCard` for Home or entity overview pages.
- Supports both New Frontend System (`./alpha`) and Legacy Frontend System (`.`).
