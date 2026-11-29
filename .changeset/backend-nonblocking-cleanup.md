---
'@kwkevinchan/backstage-plugin-temporal-backend': patch
'@kwkevinchan/backstage-plugin-temporal-node': patch
'@kwkevinchan/backstage-plugin-temporal-backend-module-actions': patch
'@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal': patch
'@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow': patch
---

Workflow actions, history page tokens and query bodies are authorized before a missing action id or invalid input is reported. Visibility values that contain an ASCII control character are refused. Workflow-changing actions require a signed-in user unless `temporal.actions.allowServiceWrites` is set. Blank numeric text from a model call is ignored, and object keys such as `__proto__` are copied without changing `Object.prototype`. A child workflow opened on a parent TemporalWorkflow entity no longer uses that entity's messages. A truncated continued-as-new history keeps the next run id. A workflow in another namespace is refused before parent executions are described. Timestamps and timer deadlines outside the range of `Date` are omitted. An empty list page token means there is no next page. Closing the Temporal client does not keep a connection that finishes opening afterwards, and an invalid `temporal.webUi.baseUrl` is logged and ignored. Scaffolder wait checks the timeout and cancellation while following continued-as-new runs, and removes its abort listener when a pause ends. A workflow-list condition that uses `not` is still refused, and that refusal is logged. The Zigflow module depends on `yaml` 2.8.3 or newer.
