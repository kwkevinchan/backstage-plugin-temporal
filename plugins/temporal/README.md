# @kwkevinchan/backstage-plugin-temporal

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-temporal.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-temporal)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@kwkevinchan/backstage-plugin-temporal)](https://socket.dev/npm/package/@kwkevinchan/backstage-plugin-temporal)

Unofficial Backstage frontend plugin for [Temporal](https://temporal.io).

## Purpose

Shows Temporal workflows next to the catalog entities that own them. Works with both the legacy and the new frontend system of Backstage 1.56.

- **Entity views:** A **Temporal** tab lists workflow executions and their progress. Cards render `TemporalWorkflow` entities (one entity represents one workflow type and its definition), alongside a standalone **Temporal** page.
- **Run details:** Displays the step graph, a **Timeline** tab (steps on a time axis), events and details, queries, and schedules.
- **Workflow and schedule controls:** Includes buttons to start, signal, update, cancel, terminate, and rerun workflows, run custom backend actions, and pause, resume, and run schedules. When `temporal.control.enabled` is `false`, the backend serves none of those routes and the buttons show nothing.
- **Browser-side codec decoding:** When `temporal.codec.endpoint` is set, the browser lazily decodes encrypted payloads against your Temporal Codec Server. This covers step inputs/outputs, marker details, and query/update results. The backend never receives decryption keys.

Optional companion modules extend the UI:

- **Zigflow definitions:** The **Definition** tab for workflows written in YAML (Zigflow) lives in [`@kwkevinchan/backstage-plugin-temporal-module-zigflow`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-zigflow/README.md).
- **LLM observability (experimental):** Install [`@kwkevinchan/backstage-plugin-temporal-module-llm`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-llm/README.md) and [`@kwkevinchan/backstage-plugin-temporal-backend-module-llm`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend-module-llm/README.md) for official Temporal AI integrations. They display model calls and tool calls in the graph with an LLM panel.
- **Approvals inbox:** A standalone `/temporal-approvals` inbox and Home card for workflows declaring `spec.approval` live in [`@kwkevinchan/backstage-plugin-temporal-module-approvals`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-approvals/README.md).

## Installation

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal
```

- Requires [`@kwkevinchan/backstage-plugin-temporal-backend`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend/README.md) at runtime. Without it, pages show an error stating that the backend does not serve the Temporal plugin and naming that package.
- Does not depend on the backend package directly.
- Shared types, permissions, and annotations live in [`@kwkevinchan/backstage-plugin-temporal-common`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-common/README.md).
- See the [repository README](https://github.com/kwkevinchan/backstage-plugin-temporal#readme) for setup of both frontend systems and configuration.

## API

### New frontend system (`@kwkevinchan/backstage-plugin-temporal/alpha`)

- **Default export:** The plugin, including the entity content, Temporal page, entity cards, APIs (`api:temporal`, `api:temporal/codec`), and operation buttons (`temporal-workflow-action:temporal/controls`, `temporal-workflow-list-action:temporal/start`, `temporal-schedule-action:temporal/controls`).
- **Disabling controls:** Set `temporal.control.enabled: false` to turn all operations off. Disable the three button extensions in `app.extensions` only to remove individual buttons.
- **Overriding extensions:** Extensions are not exported by name. Override one with `plugin.getExtension('page:temporal').override(...)` and `plugin.withOverrides(...)` (see [Extending](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md) in the repository README).
- **Blueprints:** `./alpha` exports `TemporalControlActionBlueprint`. The other five blueprints (`TemporalWorkflowActionBlueprint`, `TemporalWorkflowListActionBlueprint`, `TemporalScheduleActionBlueprint`, `TemporalWorkflowSectionBlueprint`, `TemporalStepExtensionBlueprint`) live in [`@kwkevinchan/backstage-plugin-temporal-react/alpha`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-react/README.md).

### Entry points and frontend system differences

The legacy system uses the main entry point (`.`) and the new system uses `./alpha`. Both render the same pages and read the same shared extensions, with differences in:

- Extension IDs and duplicate handling.
- Error and loading boundaries of an extension.
- Section title checks and the frame of the Temporal page.
- Action ordering and custom action `id` values.

See [Entry points and the two frontend systems](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md#entry-points-and-the-two-frontend-systems) for details.

### Legacy frontend system (`.`)

| Export                                                                                | What it is                                             |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `temporalPlugin`                                                                      | The plugin.                                            |
| `EntityTemporalContent`                                                               | Entity tab: workflow executions and details.           |
| `TemporalPage`                                                                        | Temporal page: Workflows and Executions tabs.          |
| `EntityTemporalWorkflowSummaryCard`                                                   | Workflow type card of a `TemporalWorkflow` entity.     |
| `EntityTemporalRelatedWorkflowsCard`                                                  | Workflow types a component depends on.                 |
| `isTemporalAvailable`, `isTemporalWorkflowEntity`, `getDependsOnTemporalWorkflowRefs` | Conditions for entity pages.                           |
| `TemporalClient`                                                                      | Client of the backend API (`TemporalApi`).             |
| `TemporalCodecClient`                                                                 | Browser-side Codec Server client (`TemporalCodecApi`). |
| `createTemporalControlActionDef`                                                      | A button that runs a custom backend action.            |

`EntityTemporalContent` and `TemporalPage` render the built-in operation buttons first. The `workflowActions`, `workflowListActions`, and `scheduleActions` props add custom buttons after them.

## Extension points

- **[`@kwkevinchan/backstage-plugin-temporal-react`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-react/README.md):** Exports frontend API refs (`temporalApiRef`, `TemporalApi`, `temporalCodecApiRef`, `TemporalCodecApi`) and the five workflow, schedule, and step blueprints (`./alpha`). It also exports legacy extension definition and prop types (`TemporalWorkflowActionDef`, `TemporalWorkflowSectionDef`, `TemporalWorkflowListActionDef`, `TemporalScheduleActionDef`, `TemporalStepExtensionDef`, `TemporalWorkflowExtensionProps`, `TemporalWorkflowListActionProps`, `TemporalScheduleActionProps`). Because `temporal-react` is a `web-library` package, any frontend plugin can import it without triggering `@backstage/no-mixed-plugin-imports`.
- **`@kwkevinchan/backstage-plugin-temporal`:** Keeps `TemporalControlActionBlueprint` and `createTemporalControlActionDef`. Importing them from a frontend plugin with another `pluginId` still triggers `@backstage/no-mixed-plugin-imports`.
- **`@kwkevinchan/backstage-plugin-temporal-common`:** Exports permissions, annotation constants, and backend API response types (`WorkflowDetail`, `WorkflowSummary`, and the others).
- **`./ui` (alpha):** Exports page building blocks for companion packages such as the Approvals, Zigflow, and LLM modules. Breaking changes come in a minor version while the plugin is `0.x`, never in a patch.

See [Extending](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md) for examples.
