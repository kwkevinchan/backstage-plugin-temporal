# 5. Screen tour: where the plugin appears

English | [繁體中文](../zh-TW/user-guide/05-screen-tour.md)

## Goal

Learn the four main plugin surfaces in Backstage so you know where to start each lookup.

## Prerequisites

- Sign in to Backstage with `temporal.workflow.read` or `temporal.workflow.list` permission.
- See [From Temporal concepts to the plugin](../concepts-to-plugin.md) and [The Temporal page](../../README.md#the-temporal-page) for layout details.

## Steps

1. **Entity Temporal tab**: Open any mapped entity and select the **Temporal** tab to view **Workflow executions** and **Schedules**.

<!-- screenshot-id: ug-05-entity-tab -->

![Temporal tab on a component showing the Workflow executions list and progress.](../images/entity-tab.png)

2. **`TemporalWorkflow` entity page**: Open any `TemporalWorkflow` entity to view the **Workflow type** card, stats, and **Open in Temporal UI**.

<!-- screenshot-id: ug-05-workflow-entity -->

3. **Standalone Temporal page**: Select **Temporal** (`/temporal`) in the sidebar to view **Workflows** and cross-entity **Executions**.

<!-- screenshot-id: ug-05-temporal-page -->

4. **Workflow details page**: Select any Workflow Execution to open **Steps**, **Timeline**, **Events**, **Event Groups**, and **Details**.

<!-- screenshot-id: ug-05-workflow-detail -->

![Details page of a failed execution: header and controls on top, step graph on the left, step panel on the right.](../images/details-graph.png)

## Result

- You can choose between single-entity views (entity **Temporal** tab) and cross-entity views (sidebar **Temporal** page).
- You know every execution details page provides graph, timeline, event log, and detail attribute tabs.

## Troubleshooting

| Symptom                                  | Cause and fix                                                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Temporal** is missing from the sidebar | Verify `/temporal` is mounted in the legacy app, or `page:temporal` is enabled in the new frontend.           |
| **Temporal** page reports no permission  | Cross-entity lists require `temporal.workflow.list`; use an entity **Temporal** tab for entity-scoped access. |
| **Definition** tab is missing            | Install both Zigflow modules; the tab only appears on `TemporalWorkflow` entity pages.                        |

Previous: [4. Install optional modules: LLM, Zigflow, Scaffolder, Actions](04-install-optional-modules.md) | Next: [6. Find a workflow execution](06-find-a-workflow.md)
