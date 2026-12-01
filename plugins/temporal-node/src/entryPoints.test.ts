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

describe('entry points of temporal-node', () => {
  it('exports the expected runtime symbols and service id from .', () => {
    expect(root.temporalServiceRef.id).toBe('temporal.client');
    expect(Object.keys(root).sort()).toEqual([
      'DefaultTemporalService',
      'TemporalPluginClient',
      'buildWorkflowUrl',
      'continuedAsNewRunIdOf',
      'readTemporalServiceOptions',
      'resolveWorkflowNamespace',
      'temporalServiceRef',
    ]);
  });

  it('exports the expected runtime symbols and ids from ./alpha', () => {
    expect(alpha.temporalAccessServiceRef.id).toBe('temporal.access');
    expect(alpha.temporalControlExtensionPoint.id).toBe('temporal.control');
    expect(alpha.temporalGraphExtensionPoint.id).toBe('temporal.graph');
    expect(alpha.temporalHistoryStepsServiceRef.id).toBe(
      'temporal.historySteps',
    );
    expect(alpha.temporalWorkflowPermissionResourceRef.resourceType).toBe(
      'temporal-workflow',
    );
    expect(Object.keys(alpha).sort()).toEqual([
      'inCondition',
      'quote',
      'temporalAccessServiceRef',
      'temporalControlExtensionPoint',
      'temporalGraphExtensionPoint',
      'temporalHistoryStepsServiceRef',
      'temporalWorkflowPermissionResourceRef',
    ]);
  });
});
