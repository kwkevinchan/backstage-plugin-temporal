# @kwkevinchan/backstage-plugin-temporal-module-approvals

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-temporal-module-approvals.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-temporal-module-approvals)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)

Optional frontend module of the unofficial [Backstage Temporal plugin](https://github.com/kwkevinchan/backstage-plugin-temporal) that provides:

- A standalone `/temporal-approvals` sidebar page that lists running Temporal workflows awaiting human approval. It queries once per distinct `spec.approval.searchAttribute` plus catalog lookup, with zero per-workflow N+1 queries.
- A standalone `/my-requests` sidebar page (`TemporalMyRequestsPage`) that merges the signed-in user's Scaffolder tasks and Temporal workflow runs, deduplicates `TemporalTemplate` runs into one row pointing to the Temporal workflow detail page, displays live current stage and elapsed duration, and includes an **Awaiting my approval** tab with a quick Review drawer.
- A lazy-loaded `ApprovalDrawer` that fetches `spec.approval.summaryQuery` or falls back to the workflow start input. It supports browser-side Temporal Codec Server decoding via `@kwkevinchan/backstage-plugin-temporal/ui`. It sends Approve/Reject signals or updates with schema-driven fields and `userField` attribution.
- A lightweight `TemporalPendingApprovalsCard` for Home or entity overview pages.

## Installation

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal-module-approvals
```

### New Frontend System (`./alpha`)

```tsx
import temporalApprovalsModule from '@kwkevinchan/backstage-plugin-temporal-module-approvals/alpha';

export default createApp({
  features: [
    // ...
    temporalApprovalsModule,
  ],
});
```

### Legacy Frontend System (`.`)

```tsx
import {
  TemporalApprovalsPage,
  TemporalMyRequestsPage,
  TemporalPendingApprovalsCard,
} from '@kwkevinchan/backstage-plugin-temporal-module-approvals';

// Inside <FlatRoutes>:
<Route path="/temporal-approvals" element={<TemporalApprovalsPage />} />;
<Route path="/my-requests" element={<TemporalMyRequestsPage />} />;
```

See the [full documentation](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/README.md) for configuring `spec.approval` on `TemporalWorkflow` entities and `TemporalTemplate` definitions.
