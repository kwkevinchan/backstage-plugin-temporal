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

import { buildWorkflowActionPath } from './controls';
import { buildLlmCallPath } from './llm';
import { encodePathSegment } from './pathSegment';
import {
  buildEntityWorkflowsPath,
  buildWorkflowPath,
  buildWorkflowRunPath,
} from './paths';
import {
  buildEntitySchedulesPath,
  buildScheduleOperationPath,
} from './schedules';
import { buildEntityDefinitionPath } from './zigflowDefinition';

const REJECTED = ['', '.', '..'] as const;
const RUN = { namespace: 'default', workflowId: 'order-1', runId: 'run-1' };

function rejected(name: string): string {
  return `Invalid ${name}: path segment must not be empty, "." or ".."`;
}

describe('encodePathSegment', () => {
  it('encodes a segment and keeps a dot that is part of an id', () => {
    expect(encodePathSegment('a/b', 'workflowId')).toBe('a%2Fb');
    expect(encodePathSegment('order.v2', 'workflowId')).toBe('order.v2');
    expect(encodePathSegment('...', 'workflowId')).toBe('...');
    expect(encodePathSegment('.hidden', 'workflowId')).toBe('.hidden');
    expect(encodePathSegment('..hidden', 'workflowId')).toBe('..hidden');
  });

  it('rejects an empty segment and the dot segments', () => {
    for (const value of REJECTED) {
      expect(() => encodePathSegment(value, 'workflowId')).toThrow(
        rejected('workflowId'),
      );
    }
  });
});

describe('path builders', () => {
  it('encodes workflow, run and entity paths and keeps dots inside ids', () => {
    expect(
      buildWorkflowPath({ namespace: 'a.b', workflowId: 'order.v2' }),
    ).toBe('/namespaces/a.b/workflows/order.v2');
    expect(
      buildWorkflowRunPath({
        namespace: 'default',
        workflowId: '..order',
        runId: '.run',
      }),
    ).toBe('/namespaces/default/workflows/..order/runs/.run');
    expect(
      buildEntityWorkflowsPath({
        kind: 'Component',
        namespace: 'Default',
        name: 'X.Y',
      }),
    ).toBe('/entities/component/default/x.y/workflows');
    expect(
      buildEntitySchedulesPath({
        kind: 'Component',
        namespace: 'default',
        name: 'x.y',
      }),
    ).toBe('/entities/component/default/x.y/schedules');
    expect(buildWorkflowActionPath(RUN, 'retry.now')).toBe(
      '/namespaces/default/workflows/order-1/runs/run-1/actions/retry.now',
    );
    expect(buildWorkflowActionPath(RUN, 'sync/step')).toBe(
      '/namespaces/default/workflows/order-1/runs/run-1/actions/sync%2Fstep',
    );
    expect(
      buildScheduleOperationPath(
        { namespace: 'default', scheduleId: 'nightly.v1' },
        'pause',
      ),
    ).toBe('/namespaces/default/schedules/nightly.v1/pause');
    expect(
      buildEntityDefinitionPath({
        kind: 'TemporalWorkflow',
        namespace: 'default',
        name: 'Flow.v2',
      }),
    ).toBe('/entities/temporalworkflow/default/flow.v2/definition');
    expect(buildLlmCallPath('activity-5')).toBe('/llm-calls/5');
    expect(buildLlmCallPath('step/6')).toBe('/llm-calls/step%2F6');
    expect(buildLlmCallPath('a.b')).toBe('/llm-calls/a.b');
  });

  it('rejects an empty segment and the dot segments in buildWorkflowPath', () => {
    for (const namespace of REJECTED) {
      expect(() =>
        buildWorkflowPath({ namespace, workflowId: 'order-1' }),
      ).toThrow(rejected('namespace'));
    }
    for (const workflowId of REJECTED) {
      expect(() =>
        buildWorkflowPath({ namespace: 'default', workflowId }),
      ).toThrow(rejected('workflowId'));
    }
  });

  it('rejects an empty segment and the dot segments in buildWorkflowRunPath', () => {
    for (const runId of REJECTED) {
      expect(() => buildWorkflowRunPath({ ...RUN, runId })).toThrow(
        rejected('runId'),
      );
    }
  });

  it('rejects an empty segment and the dot segments in buildEntityWorkflowsPath', () => {
    const entity = { kind: 'Component', namespace: 'default', name: 'orders' };
    for (const kind of REJECTED) {
      expect(() => buildEntityWorkflowsPath({ ...entity, kind })).toThrow(
        rejected('kind'),
      );
    }
    for (const namespace of REJECTED) {
      expect(() => buildEntityWorkflowsPath({ ...entity, namespace })).toThrow(
        rejected('namespace'),
      );
    }
    for (const name of REJECTED) {
      expect(() => buildEntityWorkflowsPath({ ...entity, name })).toThrow(
        rejected('name'),
      );
    }
  });

  it('rejects an empty segment and the dot segments in buildEntitySchedulesPath', () => {
    expect(() =>
      buildEntitySchedulesPath({
        kind: '.',
        namespace: 'default',
        name: 'orders',
      }),
    ).toThrow(rejected('kind'));
  });

  it('rejects an empty segment and the dot segments in buildWorkflowActionPath', () => {
    for (const actionId of REJECTED) {
      expect(() => buildWorkflowActionPath(RUN, actionId)).toThrow(
        rejected('actionId'),
      );
    }
    expect(() =>
      buildWorkflowActionPath({ ...RUN, runId: '..' }, 'retry'),
    ).toThrow(rejected('runId'));
  });

  it('rejects an empty segment and the dot segments in buildScheduleOperationPath', () => {
    for (const namespace of REJECTED) {
      expect(() =>
        buildScheduleOperationPath(
          { namespace, scheduleId: 'nightly' },
          'pause',
        ),
      ).toThrow(rejected('namespace'));
    }
    for (const scheduleId of REJECTED) {
      expect(() =>
        buildScheduleOperationPath(
          { namespace: 'default', scheduleId },
          'trigger',
        ),
      ).toThrow(rejected('scheduleId'));
    }
  });

  it('rejects an empty segment and the dot segments in buildEntityDefinitionPath', () => {
    const entity = {
      kind: 'TemporalWorkflow',
      namespace: 'default',
      name: 'flow',
    };
    for (const kind of REJECTED) {
      expect(() => buildEntityDefinitionPath({ ...entity, kind })).toThrow(
        rejected('kind'),
      );
    }
    for (const namespace of REJECTED) {
      expect(() => buildEntityDefinitionPath({ ...entity, namespace })).toThrow(
        rejected('namespace'),
      );
    }
    for (const name of REJECTED) {
      expect(() => buildEntityDefinitionPath({ ...entity, name })).toThrow(
        rejected('name'),
      );
    }
  });

  it('rejects an empty segment and the dot segments in buildLlmCallPath', () => {
    for (const nodeId of REJECTED) {
      expect(() => buildLlmCallPath(nodeId)).toThrow(rejected('nodeId'));
    }
  });
});
