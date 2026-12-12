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

import { Entity } from '@backstage/catalog-model';
import {
  buildEntityWorkflowsPath,
  buildWorkflowPath,
  buildWorkflowRunPath,
  getTemporalWorkflowApproval,
  isTemporalAvailable,
  parseTemporalAnnotations,
  TEMPORAL_WORKFLOW_API_VERSION,
  TEMPORAL_WORKFLOW_KIND,
  temporalPermissions,
} from './index';

const entity = (annotations: Record<string, string> = {}): Entity => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: { name: 'x', annotations },
});

describe('temporal common', () => {
  it('detects Temporal annotations', () => {
    expect(isTemporalAvailable(entity())).toBe(false);
    expect(isTemporalAvailable(entity({ 'temporal.io/task-queue': 'q' }))).toBe(
      true,
    );
  });

  it('does not open the tab for annotations without a value', () => {
    for (const value of ['', '  ', ' , ', ',,']) {
      expect(
        isTemporalAvailable(entity({ 'temporal.io/workflow-type': value })),
      ).toBe(false);
    }
    expect(isTemporalAvailable(entity({ 'temporal.io/task-queue': ' ' }))).toBe(
      false,
    );
    expect(isTemporalAvailable(entity({ 'temporal.io/namespace': '  ' }))).toBe(
      false,
    );
    expect(
      isTemporalAvailable(entity({ 'temporal.io/workflow-type': ' , a' })),
    ).toBe(true);
    // A namespace alone is what an entity with an entity reference attribute
    // sets.
    expect(
      isTemporalAvailable(entity({ 'temporal.io/namespace': 'prod' })),
    ).toBe(true);
  });

  it('parses workflow types separated by commas', () => {
    expect(
      parseTemporalAnnotations(
        entity({ 'temporal.io/workflow-type': ' a ,b,, c ' }),
      ),
    ).toEqual({
      namespace: undefined,
      taskQueue: undefined,
      workflowTypes: ['a', 'b', 'c'],
    });
  });

  it('builds encoded paths', () => {
    expect(buildWorkflowPath({ namespace: 'default', workflowId: 'a/b' })).toBe(
      '/namespaces/default/workflows/a%2Fb',
    );
    expect(
      buildWorkflowRunPath({
        namespace: 'default',
        workflowId: 'a/b',
        runId: 'r/1',
      }),
    ).toBe('/namespaces/default/workflows/a%2Fb/runs/r%2F1');
    expect(
      buildEntityWorkflowsPath({
        kind: 'Component',
        namespace: 'default',
        name: 'X',
      }),
    ).toBe('/entities/component/default/x/workflows');
  });

  it('defines catalog-entity and temporal-workflow permissions', () => {
    expect(
      temporalPermissions.map(p => [
        p.name,
        'resourceType' in p ? p.resourceType : undefined,
      ]),
    ).toEqual([
      ['temporal.workflow.read', 'catalog-entity'],
      ['temporal.workflow.list', 'temporal-workflow'],
      ['temporal.workflow.query', 'catalog-entity'],
      ['temporal.workflow.start', 'catalog-entity'],
      ['temporal.workflow.signal', 'catalog-entity'],
      ['temporal.workflow.pause', 'catalog-entity'],
      ['temporal.workflow.update', 'catalog-entity'],
      ['temporal.workflow.cancel', 'catalog-entity'],
      ['temporal.workflow.terminate', 'catalog-entity'],
      ['temporal.workflow.rerun', 'catalog-entity'],
    ]);
  });

  it('parses single-action spec.approval and returns undefined when reject is present but invalid', () => {
    const baseEntity = (approval: Record<string, any>): Entity => ({
      apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
      kind: TEMPORAL_WORKFLOW_KIND,
      metadata: { name: 'ask-human' },
      spec: {
        owner: 'group:default/platform',
        workflowType: 'codeAgentWorkflow',
        approval,
      },
    });

    expect(
      getTemporalWorkflowApproval(
        baseEntity({
          approve: { kind: 'signal', name: 'humanAnswer', label: 'Send Reply' },
        }),
      ),
    ).toEqual({
      searchAttribute: 'ApprovalPending',
      approve: { kind: 'signal', name: 'humanAnswer', label: 'Send Reply' },
    });

    expect(
      getTemporalWorkflowApproval(
        baseEntity({
          approve: { kind: 'signal', name: 'approve' },
          reject: { kind: 'signl', name: 'reject' },
        }),
      ),
    ).toBeUndefined();
  });
});
