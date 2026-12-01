# 10. Send a Signal, Update, or Query, or complete an approval

English | [繁體中文](../zh-TW/user-guide/10-send-signal-update-query.md)

## Goal

Interact with a running workflow or complete a human approval from the details page using **Signal…**, **Update…**, and **Query…**.

## Prerequisites

- **Signal…** requires `temporal.workflow.signal` permission and `temporal.control.enabled` not set to `false`.
- **Update…** requires `temporal.workflow.update` permission and a live Worker.
- **Query…** requires `temporal.workflow.query` permission and a live Worker; it still works when `temporal.control.enabled` is `false`.
- See [Glossary — message, handler, definition](../glossary.md#message-handler-definition) and [Workflow controls](../../README.md#workflow-controls).

## Steps

1. Open the running workflow details page. Workflows awaiting approval usually show `Waiting for approval` in the progress bar.

2. **Send a Signal**: Select **Signal…**, choose or enter a name (such as `addNote`), enter arguments, and select **Send signal**.

<!-- screenshot-id: ug-10-signal-dialog -->

![Send a signal dialog of ticketWorkflow. Number 2 marks the dialog with addNote selected, the Note field filled in, and the Send signal button.](../images/user-guide/ug-10-signal-dialog.excalidraw.svg)

3. **Send an Update**: Select **Update…**, choose a name, enter form or JSON arguments, add an optional `updateId`, and select **Send update**.

<!-- screenshot-id: ug-10-update-dialog -->

![Send an update dialog of ticketWorkflow. Number 3 marks the dialog with setPriority selected, JSON arguments filled in, and the Send update button.](../images/user-guide/ug-10-update-dialog.excalidraw.svg)

4. **Run a Query**: Select **Query…**, choose a name (such as `state`), enter arguments, and select **Run query** to inspect the result.

<!-- screenshot-id: ug-10-query-dialog -->

![Query the workflow dialog of ticketWorkflow. Number 4 marks the dialog with state selected, the arguments, and the Run query button.](../images/user-guide/ug-10-query-dialog.excalidraw.svg)

5. Check the dialog response and verify the step graph updates.

## Result

- **Signal** returns immediately, writes to Event History, and adds a Signal node; `Paused` runs accept Signals and process them after Unpause.
- **Update** waits for the Worker and shows the return value; validator rejections return HTTP 400 without writing to Event History.
- **Query** reads live state, returns JSON, and leaves Event History unchanged.
- Every Signal, Update, and Query writes a Backstage auditor event and records `backstage:<principal>` in Temporal.

## Troubleshooting

| Symptom                                   | Cause and fix                                                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Message name is missing from the dropdown | Verify the Worker registers the handler, or declare `spec.messages` on the `TemporalWorkflow` entity. |
| Signal or Update returns HTTP 400         | Check that `temporal.control.allowedSignals` or `allowedUpdates` allows the message name.             |
| **Update…** is disabled or returns 409    | `Paused` or closed workflows reject Updates; verify the workflow status first.                        |
| **Query…** or **Update…** returns 503     | No Worker is polling the Task Queue, or the call timed out (35 s for Query, 30 s per Update poll).    |

Previous: [9. Inspect loops and groups (Event Groups)](09-inspect-event-groups.md) | Next: [11. Cancel, terminate, pause, unpause, or rerun a workflow](11-cancel-terminate-pause-rerun.md)
