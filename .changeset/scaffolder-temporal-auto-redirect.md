---
'@kwkevinchan/backstage-plugin-scaffolder-module-temporal': minor
---

Add zero-config automatic redirect to Temporal workflow runs when a Scaffolder task completes with `temporalWorkflowUrl`:

- New Frontend System (`./alpha`): overrides `sub-page:scaffolder/tasks` with a transparent observer wrapper that preserves the original tasks page and all other template output extensions, redirecting with `replace: true` upon task completion.
- Legacy Frontend System (`.`): exports `TemporalTemplateOutputs` for `EXPERIMENTAL_TemplateOutputsComponent`, redirecting on same-origin `temporalWorkflowUrl` and falling back to `DefaultTemplateOutputs` for all other tasks.
