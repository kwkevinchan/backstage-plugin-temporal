---
'@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow': patch
---

A definition read that is rate limited is logged at warn, and a definition file over the size limit is logged at debug. The response is unchanged: HTTP 200 with the same `error` object, and the file contents are not logged.
