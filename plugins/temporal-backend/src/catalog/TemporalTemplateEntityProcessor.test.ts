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

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse, stringify } from 'yaml';
import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import type { Entity } from '@backstage/catalog-model';
import {
  catalogProcessingExtensionPoint,
  CatalogProcessorResult,
} from '@backstage/plugin-catalog-node';
import {
  TEMPORAL_INTERNAL_EXECUTION_TAG,
  TEMPORAL_TEMPLATE_API_VERSION,
  TEMPORAL_TEMPLATE_KIND,
  TEMPORAL_WORKFLOW_API_VERSION,
  TEMPORAL_WORKFLOW_KIND,
  transpileTemporalTemplate,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { catalogModuleTemporalWorkflowKind } from './index';
import { TemporalTemplateEntityProcessor } from './TemporalTemplateEntityProcessor';
import { TemporalWorkflowEntityProcessor } from './TemporalWorkflowEntityProcessor';

const location = { type: 'url', target: 'http://example.com/template.yaml' };

function validTemplate(): Entity {
  return {
    apiVersion: TEMPORAL_TEMPLATE_API_VERSION,
    kind: TEMPORAL_TEMPLATE_KIND,
    metadata: { name: 'service-approval', namespace: 'default' },
    spec: {
      owner: 'group:default/platform',
      type: 'service',
      taskQueue: 'platform-approvals',
      parameters: [
        {
          title: 'Details',
          properties: {
            name: { type: 'string' },
          },
        },
      ],
      do: [
        {
          waitForApproval: {
            listen: {
              to: {
                any: [
                  { with: { id: 'approve', type: 'signal' } },
                  { with: { id: 'reject', type: 'signal' } },
                ],
              },
            },
          },
        },
        {
          scaffold: {
            scaffolder: {
              steps: [
                {
                  id: 'fetch',
                  action: 'fetch:template',
                  input: { values: { name: '${{ parameters.name }}' } },
                },
              ],
            },
          },
        },
      ],
    },
  };
}

describe('TemporalWorkflowEntityProcessor spec.approval validation', () => {
  const processor = new TemporalWorkflowEntityProcessor();

  it('accepts valid dual-message and single-decision spec.approval blocks', async () => {
    const dual: Entity = {
      apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
      kind: TEMPORAL_WORKFLOW_KIND,
      metadata: { name: 'approval-wf', namespace: 'default' },
      spec: {
        owner: 'team-a',
        workflowType: 'approvalWorkflow',
        approval: {
          searchAttribute: 'ApprovalPending',
          summaryQuery: 'getSummary',
          approve: { kind: 'signal', name: 'approve' },
          reject: { kind: 'signal', name: 'reject' },
        },
      },
    };
    await expect(processor.validateEntityKind(dual)).resolves.toBe(true);

    const single: Entity = {
      ...dual,
      spec: {
        ...dual.spec,
        approval: {
          approve: { kind: 'update', name: 'decide', args: { approved: true } },
          reject: { kind: 'update', name: 'decide', args: { approved: false } },
        },
      },
    };
    await expect(processor.validateEntityKind(single)).resolves.toBe(true);
  });

  it('rejects invalid spec.approval shapes including invalid searchAttribute names', async () => {
    for (const badApproval of [
      { approve: { kind: 'signal', name: 'approve' } },
      {
        searchAttribute: 'Approval-Pending',
        approve: { kind: 'signal', name: 'approve' },
        reject: { kind: 'signal', name: 'reject' },
      },
      {
        approve: { kind: 'query', name: 'approve' },
        reject: { kind: 'signal', name: 'reject' },
      },
      {
        approve: { kind: 'signal', name: 'approve' },
        reject: { kind: 'signal', name: 'reject' },
        extra: true,
      },
    ]) {
      await expect(
        processor.validateEntityKind({
          apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
          kind: TEMPORAL_WORKFLOW_KIND,
          metadata: { name: 'bad-wf', namespace: 'default' },
          spec: {
            owner: 'team-a',
            workflowType: 'badWorkflow',
            approval: badApproval,
          },
        }),
      ).rejects.toThrow();
    }
  });
});

describe('TemporalTemplateEntityProcessor', () => {
  const processor = new TemporalTemplateEntityProcessor({ enabled: true });

  it('validates TemporalTemplate entities and ignores other kinds', async () => {
    await expect(processor.validateEntityKind(validTemplate())).resolves.toBe(
      true,
    );
    await expect(
      processor.validateEntityKind({
        apiVersion: 'backstage.io/v1alpha1',
        kind: 'Component',
        metadata: { name: 'x' },
        spec: { type: 'service', owner: 'a', lifecycle: 'production' },
      }),
    ).resolves.toBe(false);
    await expect(
      processor.validateEntityKind({
        ...validTemplate(),
        spec: {
          owner: 'team-a',
          type: 'service',
          taskQueue: 'q',
          parameters: {},
          do: [],
        },
      }),
    ).rejects.toThrow();
  });

  it('emits request Template, hidden execution Template, TemporalWorkflow, and owner relations', async () => {
    const results: CatalogProcessorResult[] = [];
    await processor.postProcessEntity(validTemplate(), location, r =>
      results.push(r),
    );

    const emittedEntities = results
      .filter(r => r.type === 'entity')
      .map(r => (r as { type: 'entity'; entity: Entity }).entity);
    expect(emittedEntities).toHaveLength(3);
    expect(emittedEntities.map(e => `${e.kind}:${e.metadata.name}`)).toEqual([
      'Template:service-approval',
      'Template:service-approval--exec-scaffold',
      'TemporalWorkflow:service-approval',
    ]);
    expect(emittedEntities[1].metadata.tags).toContain(
      TEMPORAL_INTERNAL_EXECUTION_TAG,
    );

    const emittedRelations = results
      .filter(r => r.type === 'relation')
      .map(
        r =>
          (r as { type: 'relation'; relation: { type: string } }).relation.type,
      );
    expect(emittedRelations).toEqual(['ownedBy', 'ownerOf']);
  });

  it('disables TemporalTemplate processing by default with an actionable error and enables it when temporal.templates.enabled is true', async () => {
    const disabledProcessors: unknown[] = [];
    await startTestBackend({
      extensionPoints: [
        [
          catalogProcessingExtensionPoint,
          { addProcessor: (p: unknown) => disabledProcessors.push(p) },
        ],
      ],
      features: [catalogModuleTemporalWorkflowKind],
    });
    expect(disabledProcessors).toContainEqual(
      expect.any(TemporalWorkflowEntityProcessor),
    );
    const disabledTemplateProc = disabledProcessors.find(
      p => p instanceof TemporalTemplateEntityProcessor,
    ) as TemporalTemplateEntityProcessor;
    expect(disabledTemplateProc).toBeDefined();

    await expect(
      disabledTemplateProc.validateEntityKind(validTemplate()),
    ).rejects.toThrow(/temporal\.templates\.enabled/);
    await expect(
      disabledTemplateProc.validateEntityKind({
        apiVersion: 'backstage.io/v1alpha1',
        kind: 'Component',
        metadata: { name: 'other' },
        spec: { type: 'service', owner: 'a', lifecycle: 'production' },
      }),
    ).resolves.toBe(false);
    const emittedWhenDisabled: CatalogProcessorResult[] = [];
    await disabledTemplateProc.postProcessEntity(validTemplate(), location, r =>
      emittedWhenDisabled.push(r),
    );
    expect(emittedWhenDisabled).toHaveLength(0);

    const enabledProcessors: unknown[] = [];
    await startTestBackend({
      extensionPoints: [
        [
          catalogProcessingExtensionPoint,
          { addProcessor: (p: unknown) => enabledProcessors.push(p) },
        ],
      ],
      features: [
        catalogModuleTemporalWorkflowKind,
        mockServices.rootConfig.factory({
          data: { temporal: { templates: { enabled: true } } },
        }),
      ],
    });
    const enabledTemplateProc = enabledProcessors.find(
      p => p instanceof TemporalTemplateEntityProcessor,
    ) as TemporalTemplateEntityProcessor;
    await expect(
      enabledTemplateProc.validateEntityKind(validTemplate()),
    ).resolves.toBe(true);
    const emittedWhenEnabled: CatalogProcessorResult[] = [];
    await enabledTemplateProc.postProcessEntity(validTemplate(), location, r =>
      emittedWhenEnabled.push(r),
    );
    expect(emittedWhenEnabled.filter(r => r.type === 'entity')).toHaveLength(3);
  });

  it('keeps examples/temporal-template-approval/prod-service-request.zigflow.yaml in sync with transpileTemporalTemplate', async () => {
    const exampleDir = resolve(
      __dirname,
      '../../../../examples/temporal-template-approval',
    );
    const input = parse(
      readFileSync(resolve(exampleDir, 'prod-service-request.yaml'), 'utf8'),
    );
    await expect(processor.validateEntityKind(input)).resolves.toBe(true);
    const { zigflowDocument } = transpileTemporalTemplate(input);
    const committed = readFileSync(
      resolve(exampleDir, 'prod-service-request.zigflow.yaml'),
      'utf8',
    );
    expect(parse(committed)).toEqual(parse(stringify(zigflowDocument)));
  });

  it('emits no hidden execution templates when scaffolderExecution is in-process and rejects unsupported syntax during catalog processing', async () => {
    const inProcessEntity: Entity = {
      ...validTemplate(),
      spec: {
        ...(validTemplate().spec as Record<string, unknown>),
        scaffolderExecution: 'in-process',
        activityTaskQueue: 'backstage-scaffolder-worker',
      },
    };
    await expect(processor.validateEntityKind(inProcessEntity)).resolves.toBe(
      true,
    );

    const results: CatalogProcessorResult[] = [];
    await processor.postProcessEntity(inProcessEntity, location, r =>
      results.push(r),
    );
    const emittedEntities = results
      .filter(r => r.type === 'entity')
      .map(r => (r as { type: 'entity'; entity: Entity }).entity);
    expect(emittedEntities.map(e => `${e.kind}:${e.metadata.name}`)).toEqual([
      'Template:service-approval',
      'TemporalWorkflow:service-approval',
    ]);

    const withFilter: Entity = {
      ...inProcessEntity,
      spec: {
        ...(inProcessEntity.spec as Record<string, unknown>),
        do: [
          {
            scaffold: {
              scaffolder: {
                steps: [
                  {
                    id: 'fetch',
                    action: 'fetch:template',
                    input: {
                      name: '${{ parameters.name | upper }}',
                    },
                  },
                ],
              },
            },
          },
        ],
      },
    };
    await expect(processor.validateEntityKind(withFilter)).rejects.toThrow(
      /filter/i,
    );
    await expect(
      processor.postProcessEntity(withFilter, location, () => undefined),
    ).rejects.toThrow(/filter/i);
  });
});
