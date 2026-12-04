---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
---

Add `spec.approval` on `TemporalWorkflow` and hybrid `kind: TemporalTemplate` transpilation:

- `temporal-common`: add `TemporalWorkflowApprovalSpec`, `TemporalWorkflowApprovalAction`, `DEFAULT_APPROVAL_SEARCH_ATTRIBUTE`, `getTemporalWorkflowApproval`, and the hybrid `TemporalTemplate` transpiler (`transpileTemporalTemplate`, `translateTemplateExpressionsToJq`) that translates unified `${{ ... }}` expressions into CNCF Serverless Workflow 1.0 jq expressions and emits Template 1, hidden `internal-only` Template 2+, `TemporalWorkflow`, and a pure Zigflow workflow document.
- `temporal-backend`: extend `TemporalWorkflow` catalog JSON schema with optional `spec.approval` and register `TemporalTemplateEntityProcessor` in `catalogModuleTemporalWorkflowKind` (behind `temporal.templates.enabled`, default `false`).
