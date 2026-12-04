# 9. Inspect loops and groups (Event Groups)

English | [繁體中文](../zh-TW/user-guide/09-inspect-event-groups.md)

## Goal

Expand and collapse nested groups and loop iterations in the step graph, the **Event Groups** tab, and **Timeline**.

## Prerequisites

- Run the workflow on Temporal Server 1.32 or later with an SDK that writes Event Groups (TypeScript SDK 1.23 or later).
- Event Groups work out of the box with no extra config keys. See [Event groups](../reference/screens-and-features.md#event-groups).
- See [Glossary — Steps inside a workflow](../glossary.md#steps-inside-a-workflow) for step and group terms.

## Steps

1. Open a workflow details page that uses Event Groups and stay on the **Steps** tab.

2. Inspect the group frames in the step graph. Outer groups wrap child groups, and expanded loop iterations stack vertically.

<!-- screenshot-id: ug-09-event-groups -->

![Step graph of groupLoop. Number 2 marks the Loop draft-review frame with three draft-review round sub-groups.](../images/user-guide/ug-09-event-groups.excalidraw.svg)

3. Select a group header bar to collapse or expand its steps and nested groups.

4. If you installed the optional LLM modules, check the aggregated token and call counts in the group header.

5. Open the **Event Groups** tab to view each group's name, status, step count, duration, and **Tokens** (with LLM modules).

<!-- screenshot-id: ug-09-event-groups-tab -->

![Event Groups tab of the same run. Number 5 marks the Event Groups tab; the orange outline marks the group names, status, step counts, and durations.](../images/user-guide/ug-09-event-groups-tab.excalidraw.svg)

6. Open the **Timeline** tab and select **Expand groups** or **Collapse groups** to inspect duration by group.

## Result

- Complex loops and multi-stage workflows collapse into readable frames instead of flat graphs with hundreds of nodes.
- Signals received during a loop iteration appear inside that iteration's frame below the main step lane.

## Troubleshooting

| Symptom                                | Cause and fix                                                                                        |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| No group frames or tab appear          | Verify Temporal Server is 1.32+, the SDK is 1.23+, and the workflow calls the Event Groups API.      |
| Header warns that groups are truncated | Histories over 5,000 events set `eventGroupsTruncated: true` and show only groups from early events. |
| **Tokens** column is missing on groups | Install both `temporal-backend-module-llm` and `temporal-module-llm`.                                |

Previous: [8. Inspect duration with Timeline](08-inspect-timeline.md) | Next: [10. Send a Signal, Update, or Query, or complete an approval](10-send-signal-update-query.md)
