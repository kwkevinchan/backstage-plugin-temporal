---
'@kwkevinchan/backstage-plugin-temporal-backend': minor
---

Gate `TemporalTemplate` catalog processing behind `temporal.templates.enabled` (default `false`) and export Permission Policy helpers for locking hidden execution templates:

- **Behavior change**: `TemporalTemplateEntityProcessor` is now disabled by default until `temporal.templates.enabled: true` is set in `app-config.yaml`. When disabled, encountering a `kind: TemporalTemplate` entity throws an actionable error reminding operators to restrict hidden execution templates first and emits no entities.
- **`@kwkevinchan/backstage-plugin-temporal-backend/alpha`**: export `restrictInternalTemporalTemplates(request, user)` and `excludeInternalTemporalTemplatesCondition` to hide `temporal.io/internal-execution-template: 'true'` templates from signed-in human users (service principals bypass `PermissionPolicy` via `ServerPermissionClient`; unauthenticated `!user` calls are left untouched).
