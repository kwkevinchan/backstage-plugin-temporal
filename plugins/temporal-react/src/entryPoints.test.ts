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

import * as root from './index';
import * as alpha from './alpha';

describe('entry points of temporal-react', () => {
  it('exports temporalApiRef and temporalCodecApiRef with their ids from .', () => {
    expect(root.temporalApiRef.id).toBe('plugin.temporal.api');
    expect(root.temporalCodecApiRef.id).toBe('plugin.temporal.codec');
    expect(Object.keys(root).sort()).toEqual([
      'temporalApiRef',
      'temporalCodecApiRef',
    ]);
  });

  it('exports the expected runtime symbols and ids from ./alpha', () => {
    expect(alpha.temporalWorkflowExtensionsApiRef.id).toBe(
      'plugin.temporal.workflow-extensions',
    );
    expect(alpha.TEMPORAL_WORKFLOW_EXTENSIONS_API_ID).toBe(
      'api:temporal/workflow-extensions',
    );
    expect(alpha.temporalWorkflowActionDataRef.id).toBe(
      'temporal.workflow-action',
    );
    expect(alpha.temporalWorkflowListActionDataRef.id).toBe(
      'temporal.workflow-list-action',
    );
    expect(alpha.temporalScheduleActionDataRef.id).toBe(
      'temporal.schedule-action',
    );
    expect(alpha.temporalWorkflowSectionDataRef.id).toBe(
      'temporal.workflow-section',
    );
    expect(alpha.temporalStepExtensionDataRef.id).toBe(
      'temporal.step-extension',
    );
    expect(Object.keys(alpha).sort()).toEqual([
      'TEMPORAL_WORKFLOW_EXTENSIONS_API_ID',
      'TemporalScheduleActionBlueprint',
      'TemporalStepExtensionBlueprint',
      'TemporalWorkflowActionBlueprint',
      'TemporalWorkflowListActionBlueprint',
      'TemporalWorkflowSectionBlueprint',
      'lazyComponent',
      'temporalScheduleActionDataRef',
      'temporalStepExtensionDataRef',
      'temporalWorkflowActionDataRef',
      'temporalWorkflowExtensionsApiRef',
      'temporalWorkflowListActionDataRef',
      'temporalWorkflowSectionDataRef',
    ]);
  });
});
