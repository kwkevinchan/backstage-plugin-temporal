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

import { createElement } from 'react';
import {
  coreExtensionData,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import scaffolderPlugin from '@backstage/plugin-scaffolder/alpha';
import {
  createFormField,
  FormFieldBlueprint,
} from '@backstage/plugin-scaffolder-react/alpha';
import { TemporalTasksSubPageWrapper } from './components/TemporalTaskRedirectObserver';

/**
 * Entry point for the new frontend system: a module of the Scaffolder with
 * the `TemporalWorkflowPicker` form field and zero-config automatic redirect
 * to Temporal workflow runs when a task outputs `temporalWorkflowUrl`.
 *
 * @packageDocumentation
 */

export { scaffolderTemporalTranslationRef } from './translation';

/**
 * The `TemporalWorkflowPicker` form field.
 *
 * @alpha
 */
export const temporalWorkflowPickerFormField = FormFieldBlueprint.make({
  name: 'temporal-workflow-picker',
  params: {
    field: () =>
      import('./components/TemporalWorkflowPicker').then(m =>
        createFormField({
          name: 'TemporalWorkflowPicker',
          component: m.TemporalWorkflowPicker,
        }),
      ),
  },
});

/**
 * Transparent override of `sub-page:scaffolder/tasks` that preserves the
 * original tasks sub-page and all other template output extensions while
 * redirecting with `replace: true` once a task completes with a same-origin
 * `temporalWorkflowUrl` output.
 *
 * @alpha
 */
export const temporalTasksAutoRedirectExtension = scaffolderPlugin
  .getExtension('sub-page:scaffolder/tasks')
  .override({
    *factory(originalFactory) {
      const output = originalFactory();
      for (const item of output) {
        if (item.id === coreExtensionData.reactElement.id) {
          yield coreExtensionData.reactElement(
            createElement(
              TemporalTasksSubPageWrapper,
              null,
              output.get(coreExtensionData.reactElement),
            ),
          );
        } else {
          yield item;
        }
      }
    },
  });

/**
 * The Scaffolder module with the Temporal form fields and automatic workflow
 * redirect observer.
 *
 * @alpha
 */
export default createFrontendModule({
  pluginId: 'scaffolder',
  extensions: [
    temporalWorkflowPickerFormField,
    temporalTasksAutoRedirectExtension,
  ],
});
