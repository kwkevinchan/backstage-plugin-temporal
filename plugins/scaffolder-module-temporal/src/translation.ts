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

import { createTranslationRef } from '@backstage/frontend-plugin-api';

/**
 * The sentences of the `TemporalWorkflowPicker` field, in English and Traditional
 * Chinese (`zh-TW`). Short labels are always in English and not in here.
 *
 * @alpha
 */
export const scaffolderTemporalTranslationRef = createTranslationRef({
  id: 'plugin.scaffolder-module-temporal',
  messages: {
    workflowPicker: {
      choose: 'Choose a workflow',
      empty: 'No workflow matches.',
      listError: 'The workflows could not be listed: {{message}}',
      loadError: 'Could not load workflows',
      loading: 'Loading workflows…',
    },
  },
  translations: {
    'zh-TW': () => import('./translations/zh-TW'),
  },
});
