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

import temporalApprovalsModule, {
  temporalApprovalsPage,
  temporalApprovalStepExtensionBlueprint,
  temporalMyRequestsPage,
} from './alpha';

describe('Temporal approvals module (new frontend system)', () => {
  it('registers the approvals page, my-requests page, and approval step extension on the temporal plugin', () => {
    expect(temporalApprovalsModule.$$type).toBe('@backstage/FrontendModule');
    expect(temporalApprovalsModule.pluginId).toBe('temporal');
    const internal = temporalApprovalsModule as unknown as {
      extensions: Array<{ id: string }>;
    };
    expect(internal.extensions).toEqual([
      expect.objectContaining({ id: 'page:temporal/approvals' }),
      expect.objectContaining({ id: 'page:temporal/my-requests' }),
      expect.objectContaining({
        id: 'temporal-step-extension:temporal/approvals',
      }),
    ]);
    expect(temporalApprovalsPage).toBeDefined();
    expect(temporalMyRequestsPage).toBeDefined();
    expect(temporalApprovalStepExtensionBlueprint).toBeDefined();
  });
});
