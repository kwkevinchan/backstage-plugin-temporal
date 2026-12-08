# @kwkevinchan/backstage-plugin-scaffolder-module-temporal

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-scaffolder-module-temporal.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-scaffolder-module-temporal)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@kwkevinchan/backstage-plugin-scaffolder-module-temporal)](https://socket.dev/npm/package/@kwkevinchan/backstage-plugin-scaffolder-module-temporal)

Scaffolder frontend module of the unofficial [Backstage Temporal plugin](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/README.md):

- `TemporalWorkflowPicker` lists workflows to choose from, for the template
  actions of
  [`@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal`](https://github.com/kwkevinchan/backstage-plugin-temporal/tree/main/plugins/scaffolder-backend-module-temporal).
  The workflows are listed with the permissions of the user filling in the
  form. Needs the Temporal frontend plugin to provide `temporalApiRef` (from
  `@kwkevinchan/backstage-plugin-temporal-react`).
- Automatic redirect when a Scaffolder task finishes with a same-origin
  `temporalWorkflowUrl` output. A hybrid `kind: TemporalTemplate` adds it
  automatically. Other templates set
  `temporalWorkflowUrl: ${{ steps.<id>.output.workflowUrl }}` in `output`.

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-scaffolder-module-temporal
```

New frontend system (`./alpha` registers both `TemporalWorkflowPicker` and
zero-config task auto-redirect via `temporalTasksAutoRedirectExtension`):

```ts
import temporalScaffolderModule from '@kwkevinchan/backstage-plugin-scaffolder-module-temporal/alpha';

export default createApp({ features: [/* ... */ temporalScaffolderModule] });
```

Legacy frontend system (`.`):

```tsx
import { ScaffolderFieldExtensions } from '@backstage/plugin-scaffolder-react';
import {
  TemporalTemplateOutputs,
  TemporalWorkflowPickerFieldExtension,
} from '@kwkevinchan/backstage-plugin-scaffolder-module-temporal';

<Route
  path="/create"
  element={
    <ScaffolderPage
      components={{
        EXPERIMENTAL_TemplateOutputsComponent: TemporalTemplateOutputs,
      }}
    />
  }
>
  <ScaffolderFieldExtensions>
    <TemporalWorkflowPickerFieldExtension />
  </ScaffolderFieldExtensions>
</Route>;
```

`TemporalTemplateOutputs` redirects with `replace: true` when a completed task
has a same-origin `temporalWorkflowUrl` in its `output` and falls back to Backstage's
`DefaultTemplateOutputs` for all other templates.

## Options

```yaml
workflow:
  title: Release to approve
  type: string
  ui:field: TemporalWorkflowPicker
  ui:options:
    entityRef: temporalworkflow:default/release # or workflowType (and namespace)
    status: Running # the default; any for every status
    searchAttribute: ApprovalPending # only workflows where this Bool is true
```

Without `entityRef`, the workflows of the namespace are listed, which needs
`temporal.workflow.list`. The value is the workflow ID. At most the 50 newest
matching workflows are offered.
