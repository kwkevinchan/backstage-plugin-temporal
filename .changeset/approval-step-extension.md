---
'@kwkevinchan/backstage-plugin-temporal-react': minor
'@kwkevinchan/backstage-plugin-temporal': minor
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
---

Add generic semantic step status overrides (`stepStatus` and `useWorkflowData`) to `TemporalStepExtensionDef` in `@kwkevinchan/backstage-plugin-temporal-react` and apply them across `StepNode`, `StepDrawer`, and the Timeline in `@kwkevinchan/backstage-plugin-temporal`.

Contribute `temporalApprovalStepExtension` from `@kwkevinchan/backstage-plugin-temporal-module-approvals` so completed `spec.approval.reject` signals/updates render with `danger` tone and `Rejected` status text (and `spec.approval.approve` renders with `success` tone and `Approved` status text) while workflows without `spec.approval` retain their default appearance.
