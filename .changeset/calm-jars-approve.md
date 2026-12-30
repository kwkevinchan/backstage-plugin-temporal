---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
---

`spec.approval.allowSelfApproval: false` on a `TemporalWorkflow` entity makes
the backend refuse the approve Signal or Update from the user who started the
run. The default is `true`. It needs
`temporal.searchAttributes.initiator`.
