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
  InvalidTemporalAnnotationError,
  parseTemporalAnnotations,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  buildEntityVisibilityQuery,
  buildNamespaceVisibilityQuery,
  inCondition,
  matchedWorkflowEntity,
  matchingWorkflowEntity,
  parseStatus,
  quote,
  scheduleBelongsToSources,
  workflowIdCondition,
} from './visibilityQuery';

function entity(annotations: Record<string, string>): Entity {
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: { name: 'orders', namespace: 'default', annotations },
    spec: {},
  };
}

const ref = 'component:default/orders';

describe('buildEntityVisibilityQuery', () => {
  it('combines task queue and workflow types', () => {
    const annotations = parseTemporalAnnotations(
      entity({
        'temporal.io/task-queue': 'orders',
        'temporal.io/workflow-type': 'a, b',
      }),
    );
    expect(buildEntityVisibilityQuery({ annotations, entityRef: ref })).toBe(
      "TaskQueue = 'orders' AND WorkflowType IN ('a', 'b')",
    );
  });

  it('adds the entity reference search attribute as an alternative', () => {
    const annotations = parseTemporalAnnotations(
      entity({ 'temporal.io/workflow-type': 'orderWorkflow' }),
    );
    expect(
      buildEntityVisibilityQuery(
        {
          annotations,
          entityRef: ref,
          entityRefAttribute: 'BackstageEntityRef',
        },
        { status: 'Failed' },
      ),
    ).toBe(
      "((WorkflowType = 'orderWorkflow') OR (BackstageEntityRef = 'component:default/orders')) AND ExecutionStatus = 'Failed'",
    );
  });

  it('refuses an empty permission filter', () => {
    expect(() =>
      buildNamespaceVisibilityQuery({ permissionFilter: '' }),
    ).toThrow('empty visibility query');
    expect(() =>
      buildNamespaceVisibilityQuery({ permissionFilter: '  ' }),
    ).toThrow('empty visibility query');
  });

  it('lists only the latest run of a workflow that continues as new', () => {
    const annotations = parseTemporalAnnotations(
      entity({ 'temporal.io/task-queue': 'orders' }),
    );
    const filter = { annotations, entityRef: ref };
    expect(buildEntityVisibilityQuery(filter, { allRuns: false })).toBe(
      "(TaskQueue = 'orders') AND ExecutionStatus != 'ContinuedAsNew'",
    );
    expect(buildEntityVisibilityQuery(filter, { allRuns: true })).toBe(
      "TaskQueue = 'orders'",
    );
    // A chosen status replaces the filter, so continued runs can be listed.
    expect(
      buildEntityVisibilityQuery(filter, {
        allRuns: false,
        status: 'ContinuedAsNew',
      }),
    ).toBe("(TaskQueue = 'orders') AND ExecutionStatus = 'ContinuedAsNew'");
  });

  it('uses only the search attribute when there is no filter annotation', () => {
    const annotations = parseTemporalAnnotations(
      entity({ 'temporal.io/namespace': 'default' }),
    );
    expect(
      buildEntityVisibilityQuery({
        annotations,
        entityRef: ref,
        entityRefAttribute: 'BackstageEntityRef',
      }),
    ).toBe("BackstageEntityRef = 'component:default/orders'");
    expect(() =>
      buildEntityVisibilityQuery({ annotations, entityRef: ref }),
    ).toThrow(/annotation/);
  });

  it.each([
    ["orders' OR WorkflowId != '"],
    ['orders" OR 1=1'],
    ['orders) OR (1=1'],
    ['orders\\'],
    ['two words'],
  ])('rejects injection in annotations: %s', value => {
    expect(() =>
      parseTemporalAnnotations(entity({ 'temporal.io/task-queue': value })),
    ).toThrow(InvalidTemporalAnnotationError);
    expect(() =>
      parseTemporalAnnotations(entity({ 'temporal.io/workflow-type': value })),
    ).toThrow(InvalidTemporalAnnotationError);
    expect(() =>
      parseTemporalAnnotations(entity({ 'temporal.io/namespace': value })),
    ).toThrow(InvalidTemporalAnnotationError);
  });

  it('rejects injected values that bypass annotation parsing', () => {
    expect(() =>
      buildEntityVisibilityQuery({
        annotations: { taskQueue: "x' OR 'a'='a", workflowTypes: [] },
        entityRef: ref,
      }),
    ).toThrow();
    expect(() =>
      buildEntityVisibilityQuery({
        annotations: { workflowTypes: ['ok'] },
        entityRef: "component:default/x' OR 'a'='a",
        entityRefAttribute: 'BackstageEntityRef',
      }),
    ).toThrow();
    expect(() =>
      buildEntityVisibilityQuery({
        annotations: { workflowTypes: ['ok'] },
        entityRef: ref,
        entityRefAttribute: 'Bad Name',
      }),
    ).toThrow();
  });
});

describe('the search attribute filter', () => {
  it('keeps the workflows whose Bool search attribute is true', () => {
    expect(
      buildNamespaceVisibilityQuery({
        workflowType: 'demoRelease',
        searchAttribute: 'ApprovalPending',
        status: 'Running',
      }),
    ).toBe(
      "WorkflowType = 'demoRelease' AND ApprovalPending = true AND ExecutionStatus = 'Running'",
    );
    expect(
      buildEntityVisibilityQuery(
        {
          annotations: { workflowTypes: ['demoRelease'] },
          entityRef: 'component:default/release',
        },
        { searchAttribute: 'ApprovalPending' },
      ),
    ).toBe("(WorkflowType = 'demoRelease') AND ApprovalPending = true");
    // With several alternatives and every run, the filter applies to all.
    expect(
      buildEntityVisibilityQuery(
        {
          annotations: { workflowTypes: ['demoRelease'] },
          entityRef: 'component:default/release',
          entityRefAttribute: 'BackstageEntityRef',
        },
        { searchAttribute: 'ApprovalPending', allRuns: true },
      ),
    ).toBe(
      "((WorkflowType = 'demoRelease') OR (BackstageEntityRef = 'component:default/release')) AND ApprovalPending = true",
    );
  });

  it('rejects names that are not search attribute names', () => {
    expect(() =>
      buildNamespaceVisibilityQuery({ searchAttribute: 'x = true OR y' }),
    ).toThrow('Invalid search attribute name');
  });
});

describe('parseStatus', () => {
  it('accepts known statuses only', () => {
    expect(parseStatus(undefined)).toBeUndefined();
    expect(parseStatus('')).toBeUndefined();
    expect(parseStatus('Running')).toBe('Running');
    expect(() => parseStatus('Unknown')).toThrow(/Invalid status/);
    expect(() => parseStatus("Running' OR '1")).toThrow(/Invalid status/);
    expect(() => parseStatus(['Running'])).toThrow(/Invalid status/);
  });
});

describe('matchedWorkflowEntity', () => {
  const annotations = { taskQueue: 'orders', workflowTypes: ['a', 'b'] };

  it('matches the same rules as the query', () => {
    const filter = { annotations, entityRef: ref };
    expect(
      matchedWorkflowEntity({ taskQueue: 'orders', workflowType: 'a' }, filter),
    ).toBeDefined();
    expect(
      matchedWorkflowEntity({ taskQueue: 'other', workflowType: 'a' }, filter),
    ).toBeUndefined();
    expect(
      matchedWorkflowEntity({ taskQueue: 'orders', workflowType: 'c' }, filter),
    ).toBeUndefined();
  });

  it('matches the entity reference search attribute when configured', () => {
    const workflow = { taskQueue: 'other', workflowType: 'c', entityRef: ref };
    expect(
      matchedWorkflowEntity(workflow, { annotations, entityRef: ref }),
    ).toBeUndefined();
    expect(
      matchedWorkflowEntity(workflow, {
        annotations,
        entityRef: ref,
        entityRefAttribute: 'BackstageEntityRef',
      }),
    ).toBeDefined();
  });
});

describe('related TemporalWorkflow entities', () => {
  const filter = {
    annotations: { workflowTypes: [] },
    entityRef: ref,
    related: [
      {
        entityRef: 'temporalworkflow:default/order',
        taskQueue: 'orders',
        workflowTypes: ['orderWorkflow'],
      },
    ],
  };

  it('adds each related entity as an alternative', () => {
    expect(buildEntityVisibilityQuery(filter)).toBe(
      "TaskQueue = 'orders' AND WorkflowType = 'orderWorkflow'",
    );
    expect(
      buildEntityVisibilityQuery({
        ...filter,
        entityRefAttribute: 'BackstageEntityRef',
      }),
    ).toBe(
      "(TaskQueue = 'orders' AND WorkflowType = 'orderWorkflow') OR (BackstageEntityRef IN ('component:default/orders', 'temporalworkflow:default/order'))",
    );
  });

  it('rejects injected values in related entities', () => {
    expect(() =>
      buildEntityVisibilityQuery({
        ...filter,
        related: [
          {
            entityRef: 'temporalworkflow:default/x',
            workflowTypes: ["a' OR '1"],
          },
        ],
      }),
    ).toThrow();
  });

  it('finds the related entity a run matches', () => {
    expect(
      matchingWorkflowEntity(
        { taskQueue: 'orders', workflowType: 'orderWorkflow' },
        filter,
      ),
    ).toBe('temporalworkflow:default/order');
    expect(
      matchedWorkflowEntity(
        { taskQueue: 'orders', workflowType: 'orderWorkflow' },
        filter,
      ),
    ).toBeDefined();
    expect(
      matchingWorkflowEntity(
        { taskQueue: 'other', workflowType: 'orderWorkflow' },
        filter,
      ),
    ).toBeUndefined();
  });

  it('returns the matched entity ref (opened entity vs related entity)', () => {
    const withOwnAnnotations = {
      ...filter,
      annotations: parseTemporalAnnotations(
        entity({ 'temporal.io/workflow-type': 'deploymentWorkflow' }),
      ),
      entityRefAttribute: 'BackstageEntityRef',
    };
    expect(
      matchedWorkflowEntity(
        { taskQueue: 'deploy', workflowType: 'deploymentWorkflow' },
        withOwnAnnotations,
      ),
    ).toBe(ref);
    expect(
      matchedWorkflowEntity(
        {
          taskQueue: 'other',
          workflowType: 'otherWorkflow',
          entityRef: ref,
        },
        withOwnAnnotations,
      ),
    ).toBe(ref);
    expect(
      matchedWorkflowEntity(
        { taskQueue: 'orders', workflowType: 'orderWorkflow' },
        withOwnAnnotations,
      ),
    ).toBe('temporalworkflow:default/order');
    expect(
      matchedWorkflowEntity(
        { taskQueue: 'other', workflowType: 'orderWorkflow' },
        withOwnAnnotations,
      ),
    ).toBeUndefined();
  });
});

describe('buildNamespaceVisibilityQuery', () => {
  it('combines the filters', () => {
    expect(buildNamespaceVisibilityQuery({})).toBe('');
    expect(
      buildNamespaceVisibilityQuery({
        workflowType: 'orderWorkflow',
        workflowIdPrefix: 'order-',
        status: 'Running',
      }),
    ).toBe(
      "WorkflowType = 'orderWorkflow' AND WorkflowId STARTS_WITH 'order-' AND ExecutionStatus = 'Running'",
    );
  });

  it('lists only the latest run of a workflow that continues as new', () => {
    expect(buildNamespaceVisibilityQuery({ allRuns: false })).toBe(
      "ExecutionStatus != 'ContinuedAsNew'",
    );
    expect(
      buildNamespaceVisibilityQuery({
        allRuns: false,
        workflowIdPrefix: 'poll-',
      }),
    ).toBe(
      "WorkflowId STARTS_WITH 'poll-' AND ExecutionStatus != 'ContinuedAsNew'",
    );
    expect(buildNamespaceVisibilityQuery({ allRuns: true })).toBe('');
    expect(
      buildNamespaceVisibilityQuery({ allRuns: false, status: 'Completed' }),
    ).toBe("ExecutionStatus = 'Completed'");
  });
});

describe('scheduleBelongsToSources', () => {
  const schedule = { workflowType: 'orderWorkflow', taskQueue: 'orders' };

  it('needs a workflow type of a source, on its task queue when it has one', () => {
    expect(
      scheduleBelongsToSources(schedule, [
        { workflowTypes: ['orderWorkflow'] },
      ]),
    ).toBe(true);
    expect(
      scheduleBelongsToSources(schedule, [
        { taskQueue: 'orders', workflowTypes: ['orderWorkflow'] },
      ]),
    ).toBe(true);
    expect(
      scheduleBelongsToSources(schedule, [
        { taskQueue: 'billing', workflowTypes: ['orderWorkflow'] },
      ]),
    ).toBe(false);
    expect(
      scheduleBelongsToSources(schedule, [
        { taskQueue: 'orders', workflowTypes: ['reportWorkflow'] },
      ]),
    ).toBe(false);
  });

  it('is not owned through a task queue alone', () => {
    expect(
      scheduleBelongsToSources(schedule, [
        { taskQueue: 'orders', workflowTypes: [] },
      ]),
    ).toBe(false);
    expect(scheduleBelongsToSources(schedule, [])).toBe(false);
  });

  it('matches one of several sources, and an unknown task queue only a source without one', () => {
    const sources = [
      { taskQueue: 'billing', workflowTypes: ['orderWorkflow'] },
      { taskQueue: 'orders', workflowTypes: ['orderWorkflow'] },
    ];
    expect(scheduleBelongsToSources(schedule, sources)).toBe(true);
    expect(
      scheduleBelongsToSources({ workflowType: 'orderWorkflow' }, sources),
    ).toBe(false);
    expect(
      scheduleBelongsToSources({ workflowType: 'orderWorkflow' }, [
        ...sources,
        { workflowTypes: ['orderWorkflow'] },
      ]),
    ).toBe(true);
  });
});

describe('workflowIdCondition', () => {
  it('matches IDs with spaces, brackets and other free text', () => {
    expect(workflowIdCondition('order-1')).toBe("WorkflowId = 'order-1'");
    expect(workflowIdCondition('nightly (eu) 2026/11')).toBe(
      "WorkflowId = 'nightly (eu) 2026/11'",
    );
    expect(workflowIdCondition('注文-1 %_')).toBe("WorkflowId = '注文-1 %_'");
  });

  it.each([
    ['a single quote', "a' OR WorkflowId != 'b"],
    ['a double quote', 'a"b'],
    ['a backslash', 'a\\b'],
    ['a newline', 'a\nb'],
    ['a NUL', 'a\u0000b'],
    ['DEL', 'a\u007fb'],
    ['nothing', ''],
  ])('refuses an ID with %s, asking for the run ID', (_name, id) => {
    expect(() => workflowIdCondition(id)).toThrow(/open the run by its run ID/);
  });
});

describe('inCondition and quote', () => {
  const valid = (value: string) => /^[a-z]+$/.test(value);

  it('builds an equality or an IN list from checked values', () => {
    expect(inCondition('WorkflowType', ['a'], valid)).toBe(
      "WorkflowType = 'a'",
    );
    expect(inCondition('WorkflowType', ['a', 'b'], valid)).toBe(
      "WorkflowType IN ('a', 'b')",
    );
  });

  it('refuses an empty list of values', () => {
    expect(() => inCondition('WorkflowType', [], valid)).toThrow(
      'No values for WorkflowType',
    );
  });

  it('refuses a value that the check does not accept', () => {
    expect(() => inCondition('WorkflowType', ['a', 'B'], valid)).toThrow(
      'Invalid value for WorkflowType',
    );
  });

  it.each(["a'b", 'a"b', 'a\\b', 'a b', 'a(b', 'a)b', 'a\nb'])(
    'quote refuses %j',
    value => {
      expect(() => quote(value)).toThrow('not allowed');
    },
  );
});
