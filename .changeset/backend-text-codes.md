---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
'@kwkevinchan/backstage-plugin-temporal': minor
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
---

What a step waits for, where a run is now and the errors of refused operations
are shown in Traditional Chinese in an app in `zh-TW`.

The API has new optional fields for it: `waitingForMessage` on a graph node,
`currentMessages` and `currentMore` on the graph and the progress of a run, and
`code` and `params` on 22 errors. The English texts next to them are unchanged.
The pages show the English text for a code they do not know, or when an older
backend sends none.

`temporal-common` exports the types `WorkflowTextMessage` and
`WorkflowCurrentMessage`. `temporal/ui` exports `currentText`.
