# @kwkevinchan/backstage-plugin-temporal-module-llm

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
