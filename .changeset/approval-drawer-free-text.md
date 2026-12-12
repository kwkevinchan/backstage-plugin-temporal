---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal': minor
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
---

Support multiline `<textarea>` fields in `SchemaArgsField` (via `'ui:widget': 'textarea'`, `'x-multiline': true`, `multiline: true`, or `format: 'textarea' | 'multiline'`) and add single-action reply mode plus optional custom button `label` to `TemporalWorkflowApprovalSpec` / `ApprovalDrawer` (allowing `spec.approval` to omit `reject` for `ask_human`-style workflows while keeping dual-button Approve/Reject flows unchanged).
