# 6. Find a workflow execution

English | [繁體中文](../zh-TW/user-guide/06-find-a-workflow.md)

## Goal

Locate a target Workflow Execution using status filters, Workflow ID prefixes, Workflow Types, and **Show all runs**.

## Prerequisites

- Hold `temporal.workflow.read` on the target entity to view its entity list.
- Hold `temporal.workflow.list` to query across entities on the sidebar **Temporal** page.
- See [The Temporal page](../reference/screens-and-features.md#the-temporal-page) for filter and Visibility behavior.
- See [Glossary — Searching workflows](../glossary.md#searching-workflows) for Visibility and Search Attribute terms.

## Steps

1. Open the target entity's **Temporal** tab, or open **Executions** on the sidebar **Temporal** page.

2. On the cross-entity **Executions** tab, enter a **Workflow type** or **Workflow ID starts with** if needed.

3. Select a status in the **Status** filter (`All`, `Running`, `Paused`, `Completed`, `Failed`, `Canceled`, `Terminated`, `Continued as new`, or `Timed out`).

4. Turn on **Show all runs** to include older runs that ended with Continue-As-New.

5. Select **Search** to apply **Workflow ID starts with** and **Workflow type**.

6. Select the **Workflow ID** in the matching row to open its details page.

<!-- screenshot-id: ug-06-find-workflow -->

![Executions tab of the Temporal page filtered by example-payment- and paymentWorkflow. Number 2 marks Workflow ID starts with; number 3 marks Status; number 4 marks Show all runs; number 6 marks the target row.](../images/user-guide/ug-06-find-workflow.excalidraw.svg)

## Result

- Filters sync to URL query parameters, so page reloads and browser back navigation keep your selection.
- When **Show all runs** is off and no status is chosen, older `Continued as new` runs stay hidden.

## Troubleshooting

| Symptom                                   | Cause and fix                                                                                |
| ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| Newly started workflow is missing         | Temporal Visibility is eventually consistent; wait a few seconds and select **Refresh**.     |
| Very old workflow is missing              | The run may have passed the Namespace retention period and expired.                          |
| Full Workflow ID returns no rows          | Verify the chosen entity, or your `temporal.workflow.list` permission.                       |
| Child workflows do not appear in the list | Entity lists hide child workflows by default; open the parent run and select the child step. |

Previous: [5. Screen tour: where the plugin appears](05-screen-tour.md) | Next: [7. Inspect workflow progress and failed steps](07-inspect-progress-and-failures.md)
