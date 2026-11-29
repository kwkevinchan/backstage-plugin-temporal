---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
'@kwkevinchan/backstage-plugin-temporal': minor
'@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow': minor
'@kwkevinchan/backstage-plugin-temporal-module-zigflow': minor
'@kwkevinchan/backstage-plugin-temporal-backend-module-actions': minor
'@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal': minor
'@kwkevinchan/backstage-plugin-scaffolder-module-temporal': minor
---

Extract shared permissions, HTTP API types and paths, catalog annotation constants, and `TemporalWorkflow` entity helpers into `@kwkevinchan/backstage-plugin-temporal-common` (`.`), with experimental types (LLM, Event Groups) and internal shared helpers in `@kwkevinchan/backstage-plugin-temporal-common/alpha`. Remove the `./common` entry points from `@kwkevinchan/backstage-plugin-temporal-backend` and `@kwkevinchan/backstage-plugin-temporal`.
