---
'@kwkevinchan/backstage-plugin-temporal-backend-module-actions': minor
---

`temporal:get-workflow` now returns `inputRequired` and `awaited` while a running workflow waits for approval (its `ApprovalPending` search attribute is true; `ApprovalGroups`, or the approvers of the run, name who has to approve). It can also return a bounded plain-text `summary` and up to 20 `artifacts` with `http`/`https` links for a completed run. This is off by default: set `temporal.actions.resultSummary.workflowTypes` to the workflow types whose result may be read. The result is read as the caller, only the agreed fields are returned, and any failure to read it leaves them out. The attribute names can be changed with `temporal.actions.approvalSignal`. The field names match the `preset: temporal` of `backstage-plugin-ai-chat`, and the output is unchanged for a caller that does not use them.
