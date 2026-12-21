---
'@kwkevinchan/backstage-plugin-temporal-common': patch
---

Emit the default `activityOptions` for `spec.scaffolderExecution: in-process` blocks with duration objects (`startToCloseTimeout: { minutes: 15 }`, `heartbeatTimeout: { seconds: 60 }`) instead of strings, so the transpiled Zigflow workflow passes Zigflow validation.
