# 8. Inspect duration with Timeline

English | [繁體中文](../zh-TW/user-guide/08-inspect-timeline.md)

## Goal

Use the **Timeline** tab to inspect queue wait time, retry backoff, and execution duration for each step.

## Prerequisites

- Open a workflow execution details page with read permission.
- See [Workflow details](../reference/screens-and-features.md#workflow-details) for Timeline details.
- See [Glossary — Steps inside a workflow](../glossary.md#steps-inside-a-workflow) for Activity and attempt terms.

## Steps

1. Select the **Timeline** tab on the workflow details page.

2. Compare bar colors on each row. Light bars show queue wait and prior retry backoff. Solid bars show the last attempt.

<!-- screenshot-id: ug-08-timeline -->

![Timeline tab of paymentWorkflow. Number 1 marks the Timeline tab; number 2 and the orange outline mark the step bars: light for time in the queue, solid for the last attempt.](../images/user-guide/ug-08-timeline.excalidraw.svg)

3. Hover over a bar to view scheduled time, start and end times, attempt count, and total duration.

4. Click and drag across the timeline area to zoom in on dense steps. Hold Ctrl (or ⌘) and scroll to zoom around the pointer, and hold Shift and scroll to pan.

5. Select **Expand groups** or **Collapse groups** if the workflow contains Event Groups.

6. Select any step bar to open the right step panel with inputs, outputs, and failure details.

## Result

- You can distinguish Worker queue backlog (long light bar) from slow Activity execution (long solid bar).
- Parallel steps align vertically on the same axis so you can read the critical path at a glance.

## Troubleshooting

| Symptom                                | Cause and fix                                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Long light bar with a short solid bar  | Check for Task Queue backlog or repeated retries by selecting the bar and inspecting attempts. |
| Need to return to the full time range  | Select **Whole run** in the timeline toolbar.                                                  |
| Steps after 5,000 events do not appear | **Timeline** shares the 5,000-event `/graph` cap; open the Temporal Web UI for full history.   |

Previous: [7. Inspect workflow progress and failed steps](07-inspect-progress-and-failures.md) | Next: [9. Inspect loops and groups (Event Groups)](09-inspect-event-groups.md)
