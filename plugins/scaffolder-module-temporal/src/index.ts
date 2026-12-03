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

/**
 * Scaffolder form field of the unofficial Backstage Temporal plugin: pick a
 * workflow, for the Temporal template actions. The legacy frontend system
 * adds it under `ScaffolderFieldExtensions`; the new one installs the
 * module from `./alpha`.
 *
 * @packageDocumentation
 */

import {
  TemporalWorkflowPicker,
  TemporalWorkflowPickerUiOptions,
} from './components/TemporalWorkflowPicker';
import { scaffolderPlugin } from '@backstage/plugin-scaffolder';
import { createScaffolderFieldExtension } from '@backstage/plugin-scaffolder-react';

export { TemporalTemplateOutputs } from './components/TemporalTaskRedirectObserver';
export type { TemporalWorkflowPickerUiOptions };

/**
 * The `TemporalWorkflowPicker` form field, for `ScaffolderFieldExtensions`
 * in the legacy frontend system.
 *
 * @public
 */
export const TemporalWorkflowPickerFieldExtension = scaffolderPlugin.provide(
  createScaffolderFieldExtension<string, TemporalWorkflowPickerUiOptions>({
    name: 'TemporalWorkflowPicker',
    component: TemporalWorkflowPicker,
  }),
);
