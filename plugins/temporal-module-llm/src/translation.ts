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

import {
  createTranslationRef,
  type TranslationFunction,
} from '@backstage/frontend-plugin-api';

/**
 * The sentences of the LLM step views, in English and Traditional
 * Chinese (`zh-TW`). Short labels are always in English and not in here.
 *
 * @alpha
 */
export const temporalLlmTranslationRef = createTranslationRef({
  id: 'plugin.temporal-module-llm',
  messages: {
    error: {
      moduleMissing:
        'The Temporal backend serves no LLM call records: add @kwkevinchan/backstage-plugin-temporal-backend-module-llm to the backend',
    },
    llmPanel: {
      loadError: 'Could not load the model call',
      loading: 'Loading the model call',
      messagesHidden_one:
        '{{hidden}} more message is not shown. The copy button of the section copies all of them.',
      messagesHidden_other:
        '{{hidden}} more messages are not shown. The copy button of the section copies all of them.',
      noInput: 'No input was recorded.',
      noOutput: 'No output.',
      noReasoning: 'No reasoning in the output.',
      noTools: 'The model asked for no tools.',
      noUsage: 'No token counts were recorded.',
      partsHidden_one:
        '{{hidden}} more part of this message is not shown. The copy button of the section copies all of them.',
      partsHidden_other:
        '{{hidden}} more parts of this message are not shown. The copy button of the section copies all of them.',
      pending:
        'The model call has not ended; its record is written when it does.',
      reasoningHidden_one:
        '{{hidden}} more reasoning part is not shown. The copy button of the section copies all of them.',
      reasoningHidden_other:
        '{{hidden}} more reasoning parts are not shown. The copy button of the section copies all of them.',
      reasoningNotReturned:
        '{{tokens}} reasoning tokens; the reasoning itself was not returned.',
      textTruncated: 'Showing the first {{shown}} of {{total}} characters.',
      toolCallsHidden_one:
        '{{hidden}} more tool call is not shown. The copy button of the section copies all of them.',
      toolCallsHidden_other:
        '{{hidden}} more tool calls are not shown. The copy button of the section copies all of them.',
      toolCallsOnly: 'Tool calls only.',
      toolInferred:
        'Matched by the tool name, the arguments and the order of the steps: the step recorded no tool call ID',
    },
    model: {
      missing: 'No LLM record',
      pending: 'Calling the model',
      unreadable: 'Record not readable here',
    },
    toolStep: {
      inferred: '{{label}}: linked to its model call by its name and order',
      inferredLink:
        '{{label}}: matched by the tool name, the arguments and the order of the steps',
    },
  },
  translations: {
    'zh-TW': () => import('./translations/zh-TW'),
  },
});

/** Gives the sentences of {@link temporalLlmTranslationRef}. */
export type Translate = TranslationFunction<typeof temporalLlmTranslationRef.T>;
