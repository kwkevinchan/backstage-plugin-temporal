# 14. Start a workflow from a Software Template (Scaffolder)

English | [繁體中文](../zh-TW/user-guide/14-start-from-template.md)

## Goal

Run a Backstage Software Template with Temporal actions from **Create** to pick a workflow, start it, and track its outcome.

## Prerequisites

- Install `@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal` and `@kwkevinchan/backstage-plugin-scaffolder-module-temporal` (see [Task 4](04-install-optional-modules.md)).
- Hold `temporal.workflow.start` (plus signal or update permissions if used) on the target entity, with `temporal.control.enabled` not `false`.
- See [Templates (Scaffolder)](../reference/screens-and-features.md#templates-scaffolder) and [Scaffolder](../public-interfaces.md#scaffolder) for action inputs and outputs.
- See [Glossary — Backstage terms](../glossary.md#backstage-terms) for Scaffolder and catalog terms.

## Steps

1. Open **Create** in the Backstage sidebar and select **Choose** on a Software Template that uses Temporal actions.

2. Select the target workflow in **TemporalWorkflowPicker**. The field value is the Workflow ID, which later `temporal:workflow:signal`, `temporal:workflow:update`, or `temporal:workflow:wait` steps use.

<!-- screenshot-id: ug-14-scaffolder-picker -->

3. Enter the remaining template parameters, select **Review**, and select **Create** to start the task.

4. Follow each step on the task execution page:
   - `temporal:workflow:start` calls the Temporal backend as you to start the workflow.
   - `temporal:workflow:wait` polls until the workflow closes, or until `untilSearchAttribute` matches.
   - `temporal:workflow:signal` and `temporal:workflow:update` send messages to the target execution.

<!-- screenshot-id: ug-14-scaffolder-task -->

5. After the task finishes, if the template outputs a same-origin Temporal workflow link (`workflowUrl` from `temporal:workflow:start`), `@kwkevinchan/backstage-plugin-scaffolder-module-temporal` automatically redirects you straight to the workflow details page (replacing the task history entry). Re-opening an already-completed task URL stays on the Scaffolder task page.

## Result

- Template actions call `/api/temporal` on behalf of the signed-in user (`onBehalfOf`), enforcing the same permissions and audit logs.
- `temporal:workflow:wait` keeps waiting while a workflow is `Paused` instead of treating it as closed.
- In the New Frontend System, auto-redirect works automatically once `@kwkevinchan/backstage-plugin-scaffolder-module-temporal/alpha` is installed; in the Legacy Frontend System, pass `components={{ TaskPageComponent: ... }}` or `TemplateOutputsComponent={TemporalTemplateOutputs}` on `ScaffolderPage`.

## Troubleshooting

| Symptom                                        | Cause and fix                                                                                                                                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalWorkflowPicker` does not render       | Verify `scaffolder-module-temporal` is registered in the frontend.                                                                                                                |
| Start step fails because controls are disabled | Check that `temporal.control.enabled` is not `false` on the Temporal backend.                                                                                                     |
| Task fails with `NotAllowedError` or HTTP 403  | Grant `temporal.workflow.start` and `read` on the entity; automated service principals are blocked.                                                                               |
| `temporal:workflow:wait` times out             | Check whether the workflow is waiting for a Worker or Signal, and review `timeoutSeconds`.                                                                                        |
| Task finishes without auto-redirecting         | Redirects only follow same-origin `/temporal/...` links. If `app.baseUrl` differs in origin from the browser URL (for example behind a reverse proxy), the page safely stays put. |

Previous: [13. Inspect AI model and tool calls](13-inspect-llm-calls.md) | Next: [15. View YAML workflow definitions and run status (Zigflow)](15-view-yaml-definition.md)
