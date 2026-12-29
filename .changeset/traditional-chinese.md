---
'@kwkevinchan/backstage-plugin-temporal': minor
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
'@kwkevinchan/backstage-plugin-temporal-module-llm': minor
'@kwkevinchan/backstage-plugin-temporal-module-zigflow': minor
'@kwkevinchan/backstage-plugin-scaffolder-module-temporal': minor
---

The frontend is available in Traditional Chinese. An app that offers the
language `zh-TW` shows the descriptions, empty states, errors and confirmation
questions of the plugins in it, with nothing to register. Buttons, table
headers, status values and Temporal terms stay in English. An app without the
language looks the same as before.

Each package exports its translation ref from `/alpha`, so that an app can
change the texts or add another language: `temporalTranslationRef`,
`temporalApprovalsTranslationRef`, `temporalLlmTranslationRef`,
`temporalZigflowTranslationRef` and `scaffolderTemporalTranslationRef`.

**BREAKING ALPHA** (`@kwkevinchan/backstage-plugin-temporal/ui`): `deadlineText`
and `stepSubtitle` take the translation function of `temporalTranslationRef` as
their first argument. `/ui` also exports `temporalTranslationRef` and the type
`TemporalTranslate`.
