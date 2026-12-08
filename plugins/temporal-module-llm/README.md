# @kwkevinchan/backstage-plugin-temporal-module-llm

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-temporal-module-llm.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-temporal-module-llm)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@kwkevinchan/backstage-plugin-temporal-module-llm)](https://socket.dev/npm/package/@kwkevinchan/backstage-plugin-temporal-module-llm)

Optional frontend module of `@kwkevinchan/backstage-plugin-temporal` that renders LLM model calls, tool calls, model-to-tool arrows, full prompt/response inspection panels, timeline markers, and event-group token totals.

Pair it with `@kwkevinchan/backstage-plugin-temporal-backend-module-llm` on the backend.

## Installation

### New frontend system

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal-module-llm
```

```tsx
import temporalPlugin from '@kwkevinchan/backstage-plugin-temporal/alpha';
import temporalLlmModule from '@kwkevinchan/backstage-plugin-temporal-module-llm/alpha';

const app = createApp({
  features: [temporalPlugin, temporalLlmModule],
});
```

### Legacy frontend system

Pass `temporalLlmStepExtension` in `stepExtensions` on `EntityTemporalContent` and `TemporalPage`:

```tsx
import { temporalLlmStepExtension } from '@kwkevinchan/backstage-plugin-temporal-module-llm';

<EntityTemporalContent stepExtensions={[temporalLlmStepExtension]} />;
<TemporalPage stepExtensions={[temporalLlmStepExtension]} />;
```
