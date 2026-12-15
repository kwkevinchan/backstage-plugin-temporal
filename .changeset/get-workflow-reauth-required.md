---
'@kwkevinchan/backstage-plugin-temporal-backend-module-actions': minor
---

`temporal:get-workflow` returns `reauthRequired: true` while a running run waits for its initiator to sign in again (`ReauthPending` search attribute is true), in the same way it returns `inputRequired` from `ApprovalPending`.
