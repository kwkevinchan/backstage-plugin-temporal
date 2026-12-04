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
  catalogConditions,
  createCatalogConditionalDecision,
} from '@backstage/plugin-catalog-backend/alpha';
import { createPermission } from '@backstage/plugin-permission-common';
import type { PolicyQueryUser } from '@backstage/plugin-permission-node';
import {
  TEMPORAL_INTERNAL_EXECUTION_ANNOTATION,
  temporalWorkflowSignalPermission,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  excludeInternalTemporalTemplatesCondition,
  restrictInternalTemporalTemplates,
} from './internalTemplates';

const catalogEntityReadPermission = createPermission({
  name: 'catalog.entity.read',
  attributes: { action: 'read' },
  resourceType: 'catalog-entity',
});

const humanUser = {
  info: {
    userEntityRef: 'user:default/bob',
    ownershipEntityRefs: ['user:default/bob', 'group:default/developers'],
  },
} as unknown as PolicyQueryUser;

describe('restrictInternalTemporalTemplates', () => {
  it('returns the exact Backstage catalog conditional decision for human users reading catalog entities', () => {
    const decision = restrictInternalTemporalTemplates(
      { permission: catalogEntityReadPermission },
      humanUser,
    );
    const expected = createCatalogConditionalDecision(
      catalogEntityReadPermission,
      {
        not: catalogConditions.hasAnnotation({
          annotation: TEMPORAL_INTERNAL_EXECUTION_ANNOTATION,
          value: 'true',
        }),
      },
    );
    expect(decision).toEqual(expected);
  });

  it('returns undefined for service principals (!user) so Temporal Workers are not blocked', () => {
    expect(
      restrictInternalTemporalTemplates(
        { permission: catalogEntityReadPermission },
        undefined,
      ),
    ).toBeUndefined();
  });

  it('returns undefined for unrelated permissions', () => {
    expect(
      restrictInternalTemporalTemplates(
        { permission: temporalWorkflowSignalPermission },
        humanUser,
      ),
    ).toBeUndefined();
  });

  it('exports excludeInternalTemporalTemplatesCondition composable with allOf', () => {
    expect(excludeInternalTemporalTemplatesCondition).toEqual({
      not: catalogConditions.hasAnnotation({
        annotation: TEMPORAL_INTERNAL_EXECUTION_ANNOTATION,
        value: 'true',
      }),
    });
  });
});
