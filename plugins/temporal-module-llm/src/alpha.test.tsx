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

import { createExtensionTester } from '@backstage/frontend-test-utils';
import { temporalStepExtensionDataRef } from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import temporalLlmModule, { temporalLlmStepExtensionBlueprint } from './alpha';
import { temporalLlmStepExtension } from './components/llmStepExtension';

describe('temporalLlmModule (alpha)', () => {
  it('registers the LLM step extension blueprint on temporal', () => {
    expect(temporalLlmModule.pluginId).toBe('temporal');
    const tester = createExtensionTester(temporalLlmStepExtensionBlueprint);
    expect(tester.get(temporalStepExtensionDataRef)).toStrictEqual(
      temporalLlmStepExtension,
    );
  });
});
