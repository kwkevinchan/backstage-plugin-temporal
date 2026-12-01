# 15. View YAML workflow definitions and run status (Zigflow)

English | [繁體中文](../zh-TW/user-guide/15-view-yaml-definition.md)

## Goal

View a Serverless Workflow YAML definition beside its flow diagram on the **Definition** tab, and overlay live run status.

## Prerequisites

- Install `@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow` and `@kwkevinchan/backstage-plugin-temporal-module-zigflow` (see [Task 4](04-install-optional-modules.md)).
- Point `spec.definition` on the `TemporalWorkflow` entity to a `.yaml` or `.yml` file allowed by `temporal.definitions.allow`.
- Hold `temporal.workflow.read` on the entity.
- See [Workflow definitions](../../README.md#workflow-definitions) for configuration and security limits.

## Steps

1. Open a YAML-defined `TemporalWorkflow` entity in **Catalog** (such as **Example YAML order workflow** locally).

2. Select the **Definition** tab to view the YAML beside the diagram. The header shows file name, size, and task count.

<!-- screenshot-id: ug-15-definition -->

![Definition tab showing the YAML workflow definition on the left and the synchronized flow diagram on the right.](../images/definition.png)

3. Select a node in the diagram to scroll and highlight its YAML block. Select a YAML line to highlight the innermost task.

4. Open the **Show a run** menu in the top right and select a recent run (such as `Completed · example-yaml-order-…`).

<!-- screenshot-id: ug-15-definition-run -->

![Definition tab with run status overlaid: task nodes are colored by outcome and show attempt counts.](../images/definition-run.png)

5. Review each task node's status color and attempt count. Select **Open the run** to jump to that execution's details page.

## Result

- You can compare the YAML definition against an actual run to see which branches ran and which tasks retried or failed.
- Code-defined `TemporalWorkflow` entities display `This workflow is written in code` with a **View the file** link.

## Troubleshooting

| Symptom                                       | Cause and fix                                                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Tab says workflow definitions are unavailable | Install `temporal-backend-module-zigflow` in the same backend as `temporal-backend`.                    |
| Remote or local YAML file fails to load       | Match remote URLs against `temporal.definitions.allow`; `file:` targets must stay in the entity folder. |
| Invalid YAML shows no raw text                | For security, parse failures or oversized files report an error without returning raw source text.      |
| Large diagram fails to lay out                | `DefinitionGraph` catches layout limit errors and keeps the left YAML viewer usable.                    |

Previous: [14. Start a workflow from a Software Template (Scaffolder)](14-start-from-template.md) | Next: [16. When data is missing: permissions, undecodable payloads, External Storage](16-troubleshoot-missing-data.md)
