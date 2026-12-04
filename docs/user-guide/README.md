# User guide

English | [繁體中文](../zh-TW/user-guide/README.md)

This user guide covers installation, configuration, daily operations, and troubleshooting with one page per task.
Terminology follows the [Glossary](../glossary.md).
The [root README](../../README.md) holds the full configuration and permission reference.

## Getting started

| #   | Task                                                                                                     | Audience           |
| --- | -------------------------------------------------------------------------------------------------------- | ------------------ |
| 0   | [Try it locally](00-try-locally.md)                                                                      | Everyone           |
| 1   | [Install the backend and frontend, and connect to Temporal](01-install-and-connect.md)                   | Platform engineers |
| 2   | [Map workflows to catalog entities](02-map-workflows-to-entities.md)                                     | Platform engineers |
| 3   | [Configure permissions and enable controls](03-configure-permissions-and-controls.md)                    | Platform engineers |
| 4   | [Install optional modules: Approvals, LLM, Zigflow, Scaffolder, Actions](04-install-optional-modules.md) | Platform engineers |

## Daily operations

| #   | Task                                                                                                     | Audience              |
| --- | -------------------------------------------------------------------------------------------------------- | --------------------- |
| 5   | [Screen tour: where the plugin appears](05-screen-tour.md)                                               | Everyone              |
| 6   | [Find a workflow execution](06-find-a-workflow.md)                                                       | Everyone              |
| 7   | [Inspect workflow progress and failed steps](07-inspect-progress-and-failures.md)                        | Everyone              |
| 8   | [Inspect duration with Timeline](08-inspect-timeline.md)                                                 | Everyone              |
| 9   | [Inspect loops and groups (Event Groups)](09-inspect-event-groups.md)                                    | Everyone              |
| 10  | [Send a Signal, Update, or Query, or complete an approval](10-send-signal-update-query.md)               | Developers, operators |
| 11  | [Cancel, terminate, pause, unpause, or rerun a workflow](11-cancel-terminate-pause-rerun.md)             | Developers, operators |
| 12  | [Manage Schedules](12-manage-schedules.md)                                                               | Developers, operators |
| 13  | [Inspect AI model and tool calls](13-inspect-llm-calls.md)                                               | AI developers         |
| 14  | [Start a workflow from a Software Template (Scaffolder)](14-start-from-template.md)                      | Developers            |
| 15  | [View YAML workflow definitions and run status (Zigflow)](15-view-yaml-definition.md)                    | Developers            |
| 17  | [Decode encrypted payloads with a Codec Server](17-configure-codec-server.md)                            | Platform engineers    |
| 18  | [Approve or reject workflows from `/temporal-approvals`](18-approve-workflows.md)                        | Approvers, operators  |
| 19  | [Configure Temporal approval roles with Keycloak and Backstage RBAC](19-configure-rbac-with-keycloak.md) | Platform engineers    |

## Troubleshooting

| #   | Task                                                                                                         | Audience |
| --- | ------------------------------------------------------------------------------------------------------------ | -------- |
| 16  | [When data is missing: permissions, undecodable payloads, External Storage](16-troubleshoot-missing-data.md) | Everyone |

Back to [Documentation](../README.md).
