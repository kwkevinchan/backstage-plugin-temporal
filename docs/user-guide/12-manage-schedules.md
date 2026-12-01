# 12. Manage Schedules

English | [繁體中文](../zh-TW/user-guide/12-manage-schedules.md)

## Goal

View Temporal Schedules for an entity or Namespace, and run **Pause**, **Resume**, or **Run now**.

## Prerequisites

- Hold `temporal.workflow.read` to view entity Schedules, or unconditional `temporal.workflow.list` to view Namespace Schedules.
- Hold `temporal.workflow.start` to operate on Schedules, and ensure `temporal.control.enabled` is not `false`.
- See [Glossary — Scheduling](../glossary.md#scheduling) and [Schedules](../reference/screens-and-features.md#schedules).

## Steps

1. Open the entity **Temporal** tab and scroll to **Schedules**, or open the schedules list on the sidebar **Temporal** page.

2. Check each row's Schedule ID, target Workflow Type, status, notes, last run time, and next scheduled run time.

<!-- screenshot-id: ug-12-schedules-list -->

![Schedules section on the entity Temporal tab. Number 2 marks the Schedule ID, state, Next run, and the Resume and Run now actions.](../images/user-guide/ug-12-schedules-list.excalidraw.svg)

3. **Pause a Schedule**: Select **Pause** on the target row, enter an optional reason, and confirm.

4. **Resume a Schedule**: Select **Resume** on a paused row, enter an optional reason, and confirm to resume firing.

5. **Trigger one run now**: Select **Run now** on the target row and confirm. Temporal applies the Schedule's overlap policy.

<!-- screenshot-id: ug-12-schedule-actions -->

![Resume this schedule? dialog of a paused Schedule. Number 4 marks the optional Reason and the Resume button.](../images/user-guide/ug-12-schedule-actions.excalidraw.svg)

## Result

- Pausing or resuming updates the Schedule status and note, and writes a Backstage auditor event.
- Selecting **Run now** starts a new Workflow Execution that appears in the matching **Workflow executions** list.

## Troubleshooting

| Symptom                                         | Cause and fix                                                                                         |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Action buttons are hidden on the Schedules list | Verify `temporal.control.enabled` is not `false` and you hold `temporal.workflow.start`.              |
| Cross-entity page shows no Schedules            | `/schedules` requires unconditional `temporal.workflow.list`; use an entity **Temporal** tab instead. |
| **Run now** starts nothing or returns 409       | The Schedule's overlap policy (default `Skip`) skipped an overlapping run, or the server rejected it. |

Previous: [11. Cancel, terminate, pause, unpause, or rerun a workflow](11-cancel-terminate-pause-rerun.md) | Next: [13. Inspect AI model and tool calls](13-inspect-llm-calls.md)
