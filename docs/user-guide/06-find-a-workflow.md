# 6. Find a workflow execution

English | [繁體中文](../zh-TW/user-guide/06-find-a-workflow.md)

## Goal

Locate a target Workflow Execution using status filters, Workflow ID prefixes, Namespaces, Workflow Types, and **Show all runs**.

## Prerequisites

- Hold `temporal.workflow.read` on the target entity to view its entity list.
- Hold `temporal.workflow.list` to query across entities on the sidebar **Temporal** page.
- See [The Temporal page](../../README.md#the-temporal-page) for filter and Visibility behavior.

## Steps

1. Open the target entity's **Temporal** tab, or open **Executions** on the sidebar **Temporal** page.

2. On the cross-entity **Executions** tab, select a **Namespace**, then enter a **Workflow type** or **Workflow ID prefix**.

3. Select a status in the **Status** filter (`Running`, `Paused`, `Failed`, `Completed`, `Canceled`, `Terminated`, `TimedOut`, or `ContinuedAsNew`).

4. Turn on **Show all runs** to include older runs that ended with Continue-As-New.

5. If your workflow sets a custom Bool Search Attribute (such as `ApprovalPending`), select its filter to find pending runs.

6. Select the **Workflow ID** in the matching row to open its details page.

<!-- screenshot-id: ug-06-find-workflow -->

## Result

- Filters sync to URL query parameters, so page reloads and browser back navigation keep your selection.
- When **Show all runs** is off and no status is chosen, older `ContinuedAsNew` runs stay hidden.

## Troubleshooting

| Symptom                                   | Cause and fix                                                                                      |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Newly started workflow is missing         | Temporal Visibility is eventually consistent; wait a few seconds and select **Refresh**.           |
| Very old workflow is missing              | The run may have passed the Namespace retention period and expired.                                |
| Full Workflow ID returns no rows          | Verify the selected **Namespace**, the chosen entity, or your `temporal.workflow.list` permission. |
| Child workflows do not appear in the list | Entity lists hide child workflows by default; open the parent run and select the child step.       |

Previous: [5. Screen tour: where the plugin appears](05-screen-tour.md) | Next: [7. Inspect workflow progress and failed steps](07-inspect-progress-and-failures.md)
