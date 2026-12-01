# 11. Cancel, terminate, pause, unpause, or rerun a workflow

English | [繁體中文](../zh-TW/user-guide/11-cancel-terminate-pause-rerun.md)

## Goal

Control a workflow lifecycle from the details page with **Cancel**, **Terminate**, **Pause**, **Unpause**, or **Rerun**.

## Prerequisites

- Ensure `temporal.control.enabled` is not `false`.
- Hold the matching permission: `temporal.workflow.cancel`, `temporal.workflow.terminate`, `temporal.workflow.pause` (with `temporal.control.pauseEnabled: true`), or `temporal.workflow.rerun`.
- See [Glossary — Communicating with workflows](../glossary.md#communicating-with-workflows) and [Workflow controls](../reference/permissions.md#workflow-controls).

## Steps

1. **Cancel gracefully**: Open a running workflow, select **Cancel**, and confirm **Cancel workflow**. The workflow can run cleanup before ending as `Canceled`.

2. **Terminate immediately**: Open a running workflow, select **Terminate**, enter a reason, and confirm. The server marks it `Terminated` without cleanup.

<!-- screenshot-id: ug-11-terminate-dialog -->

![Terminate this workflow? dialog of a running ticketWorkflow. Number 2 marks the required Reason and the Terminate button.](../images/user-guide/ug-11-terminate-dialog.excalidraw.svg)

3. **Pause and unpause**: Select **Pause** on a running workflow with an optional reason to stop new task dispatch. Select **Unpause** to resume.

<!-- screenshot-id: ug-11-pause-unpause -->

![Pause this workflow? dialog of a running ticketWorkflow. Number 3 marks the optional Reason and the Pause button.](../images/user-guide/ug-11-pause-unpause.excalidraw.svg)

4. **Rerun with the same inputs**: Open a **closed** workflow, select **Rerun**, and select **Rerun** in the dialog to confirm.

<!-- screenshot-id: ug-11-rerun-dialog -->

![Run this workflow again? dialog of a closed orderWorkflow. Number 4 marks the Rerun confirm button.](../images/user-guide/ug-11-rerun-dialog.excalidraw.svg)

## Result

- **Cancel** and **Terminate** target `firstExecutionRunId`, so they hit the current run even after Continue-As-New.
- The **Terminate** reason appears in the header (`Stopped at: Terminated: <reason>`) and under **Failure** on the **Details** tab.
- **Pause** and **Unpause** record `WorkflowExecutionPaused` and `WorkflowExecutionUnpaused` events in the step graph and Event History.
- **Rerun** starts a new execution (`<old-id>-rerun-<suffix>` by default) and opens it without overwriting the closed run.

## Troubleshooting

| Symptom                                   | Cause and fix                                                                                   |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Workflow keeps running after **Cancel**   | The workflow code may be running cleanup or ignoring cancel; use **Terminate** to stop at once. |
| **Terminate** or **Rerun** returns 409    | The run chain already closed, the Workflow ID exists, or you tried **Rerun** on a running run.  |
| **Pause** or **Unpause** button is hidden | Verify `temporal.control.pauseEnabled: true` and `temporal.workflow.pause` permission.          |
| **Pause** returns HTTP 501                | Verify Temporal Server is 1.30 or later with `frontend.WorkflowPauseEnabled` enabled.           |

Previous: [10. Send a Signal, Update, or Query, or complete an approval](10-send-signal-update-query.md) | Next: [12. Manage Schedules](12-manage-schedules.md)
