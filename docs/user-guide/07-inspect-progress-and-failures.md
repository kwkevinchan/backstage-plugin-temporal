# 7. Inspect workflow progress and failed steps

English | [繁體中文](../zh-TW/user-guide/07-inspect-progress-and-failures.md)

## Goal

Open a workflow details page and use the step graph, step panel, and **Details** tab to inspect progress or failure causes.

## Prerequisites

- Hold `temporal.workflow.read` on the target entity, or `temporal.workflow.list` covering the workflow.
- See [Workflow details](../reference/screens-and-features.md#workflow-details) for graph rules and truncation limits.
- See [Glossary — History and replay](../glossary.md#history-and-replay) for Event History terms.

## Steps

1. Select a workflow from the executions list to open its details page on the default **Steps** tab.

2. Check the header status, run position (such as `Run 2 of 3`), and progress summary. Select **← Run 1** to view an earlier run.

3. Find the red (failed) or blue (running) node in the step graph. Select it to open the step panel.

<!-- screenshot-id: ug-07-details-graph -->

![Details page of a failed paymentWorkflow. Number 2 marks Failed at chargeCard in the summary row; number 3 marks the red failed step; number 4 marks the error and input in the step panel.](../images/user-guide/ug-07-details-graph.excalidraw.svg)

4. Inspect the failure type, error message, attempt count (such as `×3`), inputs, and result in the right panel.

5. If the step is a child workflow, select the **Workflow** link in the panel to open its details page.

6. Open the **Details** tab and expand **Failure** to inspect up to 20 `cause` levels. Also check **Pending activities** and Search Attributes.

7. Open the **Events** tab to inspect **Grouped** or **Raw** events. Turn on **Show workflow tasks** to include internal task events.

## Result

- You can pinpoint which step failed, how many times it retried, what inputs it received, and the root cause.
- Running executions refresh every 10 seconds while the browser tab stays in front; toggle **Auto refresh** to pause updates.

## Troubleshooting

| Symptom                                 | Cause and fix                                                                                            |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Graph banner warns of truncated history | The backend reads up to 5,000 events per graph; select **Open in Temporal UI** for full history.         |
| Long chain does not render a graph      | Runs over `CHAIN_LAYOUT_LIMIT` (1,200) or `COMPOUND_LIMIT` (1,000) fall back to **Steps** or **Events**. |
| Activity shows `Waiting for a worker`   | No Worker is polling that Task Queue; check the owning team's Worker deployment.                         |
| Running execution does not auto-refresh | Verify **Auto refresh** is on and the tab is active; **Raw** events require a manual **Refresh**.        |

Previous: [6. Find a workflow execution](06-find-a-workflow.md) | Next: [8. Inspect duration with Timeline](08-inspect-timeline.md)
