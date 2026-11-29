---
'@kwkevinchan/backstage-plugin-temporal-common': patch
'@kwkevinchan/backstage-plugin-temporal-backend': patch
'@kwkevinchan/backstage-plugin-temporal': patch
'@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal': patch
---

`GET .../result` and a workflow graph step's `input` and `result` are typed as the decoded payload shell (`{ encoding, value }`, `{ encoding, size, undecodable: true }`, or `{ encoding, external }`), matching the JSON those routes already return. Several payloads stay an array of those shells, and an empty payload list stays `null`. A marker step's `input` is a map of those values keyed by detail name. `temporal:workflow:wait` documents that shell (a JSON value is `result.value`); `temporal:workflow:update` still returns the unwrapped value. A step left open after the workflow has stopped running no longer pulses.
