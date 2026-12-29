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
 * The sentences of the Definition tab, in English and Traditional
 * Chinese (`zh-TW`). Short labels are always in English and not in here.
 *
 * @alpha
 */
export const temporalZigflowTranslationRef = createTranslationRef({
  id: 'plugin.temporal-module-zigflow',
  messages: {
    definition: {
      empty: 'No file to show.',
      loadError: 'The definition could not be loaded',
      loading: 'Loading the definition',
      noGraph: 'No graph: the file has no task list.',
      notMarked: 'Not marked: no event in the history names this task',
      runLoadError: 'The run could not be loaded',
      runsLoadError: 'Runs could not be loaded',
      invalidSpec: 'Invalid spec.definition',
      wrongEntityTitle: 'Not a TemporalWorkflow entity',
      wrongEntityDescription:
        'The Definition tab only works on entities of kind TemporalWorkflow.',
    },
    definitionError: {
      format: 'The definition may not be a Serverless Workflow',
      notYaml: 'The definition is not valid YAML',
      notYamlLine: 'The definition is not valid YAML (line {{line}})',
      tooLarge: 'The definition file is too large',
      unreadable: 'The definition could not be read',
    },
    definitionGraph: {
      layoutError: 'The graph could not be laid out',
      tooManyArrows:
        'This definition has too many arrows to lay out as a graph.',
    },
    error: {
      moduleMissing:
        'The Temporal backend serves no workflow definitions: add @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow to the backend',
    },
    legend: {
      notMarked:
        'Tasks without an event in the history (set, switch, wait, raise) are not marked.',
      unmatched: '{{steps}} steps of the run match no task.',
    },
    overlay: {
      noMatchTitle: 'No tasks matched this run',
      noMatchDescription:
        "None of the events in this run matched a task in the definition. The worker's activity names or workflow type may differ from the definition.",
      noMatchTruncatedTitle: 'No tasks matched this run (history truncated)',
      noMatchTruncatedDescription:
        "None of the first events read from this truncated history matched a task in the definition. The worker's activity names or workflow type may differ from the definition, or matching tasks may have run later in the unread part of the history.",
      truncatedTitle: 'History truncated — only the start was matched',
      truncatedDescription:
        'The history is too long to read in full, so only the first events were matched against the definition. Tasks marked Unknown may have run later.',
    },
    sourceLinks: {
      description: 'This workflow is written in code. Its source:',
      empty:
        'The entity has no {{sourceLocation}} or {{viewUrl}} annotation. Add one to link the code here, or add spec.definition with format serverless-workflow for a workflow written in YAML.',
    },
  },
  translations: {
    'zh-TW': () => import('./translations/zh-TW'),
  },
});

/** Gives the sentences of {@link temporalZigflowTranslationRef}. */
export type Translate = TranslationFunction<
  typeof temporalZigflowTranslationRef.T
>;
