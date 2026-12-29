/*
 * Copyright 2026 The backstage-plugin-temporal Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { TemporalStepExtensionBlueprint } from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import { temporalLlmStepExtension } from './components/llmStepExtension';

/**
 * Entry point for the new frontend system: a module of the Temporal plugin
 * (default export) that registers LLM step rendering, tool-call arrows,
 * model-call inspection panels, timeline icons and event-group token totals.
 *
 * @packageDocumentation
 */

export { temporalLlmTranslationRef } from './translation';

/**
 * Step extension for LLM model calls and tool calls
 * (`temporal-step-extension:temporal/llm`).
 *
 * @alpha
 */
export const temporalLlmStepExtensionBlueprint =
  TemporalStepExtensionBlueprint.make({
    name: 'llm',
    params: {
      extension: temporalLlmStepExtension,
    },
  });

/**
 * Module of the Temporal plugin (`@kwkevinchan/backstage-plugin-temporal/alpha`)
 * for the new frontend system: adds LLM step views.
 *
 * @alpha
 */
export default createFrontendModule({
  pluginId: 'temporal',
  extensions: [temporalLlmStepExtensionBlueprint],
});
