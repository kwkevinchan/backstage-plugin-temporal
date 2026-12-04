# @kwkevinchan/backstage-plugin-temporal

Unofficial Backstage frontend plugin for [Temporal](https://temporal.io).

## Purpose

Shows Temporal workflows next to the catalog entities that own them: a
**Temporal** tab with the workflow executions and their progress, a details page with
the step graph, a **Timeline** tab (steps on a time axis), events and details, queries,
schedules, cards for
`TemporalWorkflow` entities (one entity is one workflow type and its
definition) and a **Temporal** page. Works with the legacy
and the new frontend system of Backstage 1.56. The **Definition** tab for
workflows written in YAML (Zigflow) is a separate package,
[`@kwkevinchan/backstage-plugin-temporal-module-zigflow`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-zigflow/README.md).
Model calls and tool calls of the official Temporal AI integrations are shown
in the graph with an LLM panel when you install the separate
[`@kwkevinchan/backstage-plugin-temporal-module-llm`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-llm/README.md)
and
[`@kwkevinchan/backstage-plugin-temporal-backend-module-llm`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend-module-llm/README.md)
packages (experimental shape). A standalone `/temporal-approvals` inbox and
Home card for workflows declaring `spec.approval` live in
[`@kwkevinchan/backstage-plugin-temporal-module-approvals`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-approvals/README.md).
When `temporal.codec.endpoint` is set, the browser lazily decodes encrypted
step inputs/outputs, marker details, and query/update results against your
Temporal Codec Server without giving decryption keys to the backend. The buttons that start, signal, update, cancel, terminate and
rerun workflows, run custom backend actions, and pause, resume, and run
schedules come with the plugin. They show nothing when
`temporal.control.enabled` is false (the backend then serves none of those
routes).

## Installation

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal
```

It needs the backend plugin
[`@kwkevinchan/backstage-plugin-temporal-backend`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend/README.md):
without it the pages show an error that says the backend does not serve the
Temporal plugin and names that package. This package does not depend on the
backend package. Shared types, permissions, and annotations live in
[`@kwkevinchan/backstage-plugin-temporal-common`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-common/README.md).
See the [repository README](https://github.com/kwkevinchan/backstage-plugin-temporal#readme) for the setup of both frontend systems and
the configuration.

## API

New frontend system (`@kwkevinchan/backstage-plugin-temporal/alpha`):
the default export is the plugin, with the entity content, the Temporal
page, the entity cards, the APIs (`api:temporal`, `api:temporal/codec`) and the buttons of the operations
(`temporal-workflow-action:temporal/controls`,
`temporal-workflow-list-action:temporal/start` and
`temporal-schedule-action:temporal/controls`). To turn the operations off,
set `temporal.control.enabled: false`. Disable the three button extensions in
`app.extensions` only to remove individual buttons. The plugin's extensions
are not exported by name. To change one, use
`plugin.getExtension('page:temporal').override(...)` with
`plugin.withOverrides(...)` (see
[Extending](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md)
in the repository README). Besides the plugin, `./alpha` exports `TemporalControlActionBlueprint`. The
other five blueprints (`TemporalWorkflowActionBlueprint`,
`TemporalWorkflowListActionBlueprint`, `TemporalScheduleActionBlueprint`,
`TemporalWorkflowSectionBlueprint`, `TemporalStepExtensionBlueprint`) live in
[`@kwkevinchan/backstage-plugin-temporal-react/alpha`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-react/README.md).

The legacy system uses the main entry point (`.`) and the new one `./alpha`.
Both show the same pages and read the same shared extensions, but they differ
in the extension ID and how duplicates are handled, in the error and loading
boundary of an extension, in the check of a section title, in the frame of the
Temporal page, and in the order and the custom `id` of actions. See [Entry
points and the two frontend
systems](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md#entry-points-and-the-two-frontend-systems)
in the repository README.

Legacy frontend system:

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

`EntityTemporalContent` and `TemporalPage` show the buttons of the
operations first. The `workflowActions`, `workflowListActions`, and
`scheduleActions` props add yours after them.

## Extension points

The frontend API refs (`temporalApiRef`, `TemporalApi`, `temporalCodecApiRef`,
`TemporalCodecApi`), the legacy extension
definition and prop types (`TemporalWorkflowActionDef`,
`TemporalWorkflowSectionDef`, `TemporalWorkflowListActionDef`,
`TemporalScheduleActionDef`, `TemporalStepExtensionDef`,
`TemporalWorkflowExtensionProps`, `TemporalWorkflowListActionProps`,
`TemporalScheduleActionProps`), and the five workflow/schedule/step blueprints
(`./alpha`) live in
[`@kwkevinchan/backstage-plugin-temporal-react`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-react/README.md).
Because `temporal-react` is a `web-library` package, any frontend plugin can
import it without triggering `@backstage/no-mixed-plugin-imports`.
`TemporalControlActionBlueprint` and `createTemporalControlActionDef` remain in
`@kwkevinchan/backstage-plugin-temporal`, so importing them from a frontend
plugin with another `pluginId` still triggers
`@backstage/no-mixed-plugin-imports`.

The permissions, the annotation constants and the response types of the
backend API (`WorkflowDetail`, `WorkflowSummary` and the others) are in
`@kwkevinchan/backstage-plugin-temporal-common`. `./ui`
has building blocks of the pages for companion packages such as the Approvals,
Zigflow, and LLM modules (alpha: a change that breaks them comes in a minor
version while the plugin is `0.x`, never in a patch).

See [Extending](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md) in the repository README for
examples.
