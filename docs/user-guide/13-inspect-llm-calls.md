# 13. Inspect AI model and tool calls

English | [繁體中文](../zh-TW/user-guide/13-inspect-llm-calls.md)

## Goal

Inspect model calls, prompts, reasoning, tool calls, and token usage for official Temporal AI integrations in the step graph and **LLM** panel.

## Prerequisites

- Install `@kwkevinchan/backstage-plugin-temporal-backend-module-llm` and `@kwkevinchan/backstage-plugin-temporal-module-llm` (see [Task 4](04-install-optional-modules.md)).
- Hold read permission for the target workflow (same as `/graph`; no extra permission or config key is needed).
- See [Model calls and tool calls](../../README.md#model-calls-and-tool-calls) for supported integrations and limits.

## Steps

1. Open a workflow execution that uses an official Temporal AI integration (such as `example-agent-…` or `mixedAgentWorkflow` locally).

2. Find model call cards and dashed tool nodes in the **Steps** graph. Model cards show model name, tokens, duration, and tool count.

<!-- screenshot-id: ug-13-llm-graph -->

![Vercel AI SDK model call graph showing model cards with token counts and duration, and dashed edges to tool call nodes.](../images/llm-graph.png)

3. Check the link badge on tool nodes. Tool calls matched without a recorded tool call ID show **Inferred link**.

4. Select a model card to open the **LLM** panel. Inspect **Input**, **Thinking**, **Output**, **Tool calls**, **Usage**, and **Details**.

<!-- screenshot-id: ug-13-llm-panel -->

![LLM panel for a model call showing Input, expanded Thinking, Output, Tool calls, and token Usage.](../images/llm-panel.png)

5. Select **Go to step →** in **Tool calls** to jump to that tool node. Use the tool panel link to return.

6. Expand **Raw JSON** at the bottom of the panel for raw payloads. Each section includes a copy button.

7. Open **Timeline** to see model and tool markers, or open **Event Groups** to view the **Tokens** column.

## Result

- You can inspect full agent conversations, reasoning traces, and tool call chains from Event History without changing Worker code.
- Content over 50,000 characters per section or 200 messages truncates on screen while keeping full copy support.

## Troubleshooting

| Symptom                                               | Cause and fix                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Model steps appear as plain Activity boxes            | Verify both LLM modules are installed and no encrypting Payload Codec hides the payloads.        |
| Panel reports missing `temporal-backend-module-llm`   | Register `@kwkevinchan/backstage-plugin-temporal-backend-module-llm` in the backend.             |
| Panel omits inputs or shows External Storage location | The model call payload is stored in External Storage; the plugin does not read external objects. |
| Model call past 5,000 events returns HTTP 404         | `GET .../llm-calls/:eventId` shares the 5,000-event cap; open the Temporal Web UI instead.       |

Previous: [12. Manage Schedules](12-manage-schedules.md) | Next: [14. Start a workflow from a Software Template (Scaffolder)](14-start-from-template.md)
