---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal': minor
---

Automatically notify workflow approvers via `@backstage/plugin-notifications-node` when `temporal:workflow:start` starts a `TemporalWorkflow` entity declaring `spec.approval` and `temporal.approval.notifications.enabled` is `true`:

- Prefers dynamic `input.approvers` over static `spec.approval.approvers`.
- Links recipients to `/temporal-approvals` with the workflow title and initiator.
- Supports per-step and per-workflow opt-out via `notifyApprovers: false` (and `spec.approval.notifyApprovers: false` in `TemporalTemplate` / `TemporalWorkflow`).
- Best-effort and checkpointed: missing `@backstage/plugin-notifications-backend` logs a warning without failing workflow start.
