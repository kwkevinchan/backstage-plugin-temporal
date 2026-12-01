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

import { ComponentType, lazy, Suspense } from 'react';
import type { Entity } from '@backstage/catalog-model';
import {
  createExtensionBlueprint,
  createExtensionDataRef,
  ExtensionBoundary,
} from '@backstage/frontend-plugin-api';
import type {
  TemporalSchedule,
  WorkflowDetail,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import type {
  TemporalWorkflowActionDef,
  TemporalWorkflowExtensionProps,
  TemporalScheduleActionDef,
  TemporalScheduleActionProps,
  TemporalStepExtensionDef,
  TemporalWorkflowListActionDef,
  TemporalWorkflowListActionProps,
  TemporalWorkflowSectionDef,
} from './extensions';

/**
 * Extension data with a workflow action.
 *
 * @alpha
 */
export const temporalWorkflowActionDataRef =
  createExtensionDataRef<TemporalWorkflowActionDef>().with({
    id: 'temporal.workflow-action',
  });

/**
 * Extension data with a workflow list action.
 *
 * @alpha
 */
export const temporalWorkflowListActionDataRef =
  createExtensionDataRef<TemporalWorkflowListActionDef>().with({
    id: 'temporal.workflow-list-action',
  });

/**
 * Extension data with a schedule action.
 *
 * @alpha
 */
export const temporalScheduleActionDataRef =
  createExtensionDataRef<TemporalScheduleActionDef>().with({
    id: 'temporal.schedule-action',
  });

/**
 * Extension data with a workflow section.
 *
 * @alpha
 */
export const temporalWorkflowSectionDataRef =
  createExtensionDataRef<TemporalWorkflowSectionDef>().with({
    id: 'temporal.workflow-section',
  });

/**
 * Extension data with a workflow step renderer / decorator extension.
 *
 * @alpha
 */
export const temporalStepExtensionDataRef =
  createExtensionDataRef<TemporalStepExtensionDef>().with({
    id: 'temporal.step-extension',
  });

/**
 * The workflow extensions API of the Temporal plugin collects the
 * extensions; the entity tab and the Temporal page both read it.
 *
 * @alpha
 */
export const TEMPORAL_WORKFLOW_EXTENSIONS_API_ID =
  'api:temporal/workflow-extensions';
const ATTACH_ID = TEMPORAL_WORKFLOW_EXTENSIONS_API_ID;

/**
 * Wraps an async component loader in `ExtensionBoundary` and `Suspense`, used
 * by the Temporal extension blueprints.
 *
 * @alpha
 */
export function lazyComponent<P extends object>(
  node: Parameters<typeof ExtensionBoundary>[0]['node'],
  loader: () => Promise<ComponentType<P>>,
): ComponentType<P> {
  // Typed loosely: React cannot check the props of a generic lazy component.
  const Lazy = lazy<ComponentType<any>>(() =>
    loader().then(component => ({ default: component })),
  );
  return (props: P) => (
    <ExtensionBoundary node={node}>
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    </ExtensionBoundary>
  );
}

/**
 * Adds a control to the action bar of the workflow details page.
 *
 * @example
 * ```tsx
 * TemporalWorkflowActionBlueprint.make({
 *   name: 'approve',
 *   params: {
 *     loader: () => import('./ApproveButton').then(m => m.ApproveButton),
 *     filter: workflow => workflow.status === 'Running',
 *   },
 * });
 * ```
 *
 * A button that runs a custom action of the backend comes from
 * `TemporalControlActionBlueprint`.
 *
 * @alpha
 */
export const TemporalWorkflowActionBlueprint = createExtensionBlueprint({
  kind: 'temporal-workflow-action',
  attachTo: { id: ATTACH_ID, input: 'actions' },
  output: [temporalWorkflowActionDataRef],
  dataRefs: { action: temporalWorkflowActionDataRef },
  *factory(
    params: {
      /** Loads the control to show. */
      loader: () => Promise<ComponentType<TemporalWorkflowExtensionProps>>;
      filter?: (workflow: WorkflowDetail) => boolean;
    },
    { node },
  ) {
    yield temporalWorkflowActionDataRef({
      id: node.spec.id,
      component: lazyComponent(node, params.loader),
      filter: params.filter,
    });
  },
});

/**
 * Adds a control above the workflow lists: the list of an entity and the
 * Temporal page. `filter` gets the entity, absent on the Temporal page.
 *
 * @example
 * ```tsx
 * TemporalWorkflowListActionBlueprint.make({
 *   name: 'export',
 *   params: {
 *     loader: () => import('./ExportButton').then(m => m.ExportButton),
 *     filter: ({ entity }) => entity !== undefined,
 *   },
 * });
 * ```
 *
 * @alpha
 */
export const TemporalWorkflowListActionBlueprint = createExtensionBlueprint({
  kind: 'temporal-workflow-list-action',
  attachTo: { id: ATTACH_ID, input: 'listActions' },
  output: [temporalWorkflowListActionDataRef],
  dataRefs: { listAction: temporalWorkflowListActionDataRef },
  *factory(
    params: {
      /** Loads the control to show. */
      loader: () => Promise<ComponentType<TemporalWorkflowListActionProps>>;
      filter?: (context: { entity?: Entity }) => boolean;
    },
    { node },
  ) {
    yield temporalWorkflowListActionDataRef({
      id: node.spec.id,
      component: lazyComponent(node, params.loader),
      filter: params.filter,
    });
  },
});

/**
 * Adds a control to each schedule of the schedule lists: the schedules of
 * an entity and of the Temporal page.
 *
 * @alpha
 */
export const TemporalScheduleActionBlueprint = createExtensionBlueprint({
  kind: 'temporal-schedule-action',
  attachTo: { id: ATTACH_ID, input: 'scheduleActions' },
  output: [temporalScheduleActionDataRef],
  dataRefs: { scheduleAction: temporalScheduleActionDataRef },
  *factory(
    params: {
      /** Loads the control to show. */
      loader: () => Promise<ComponentType<TemporalScheduleActionProps>>;
      filter?: (schedule: TemporalSchedule) => boolean;
    },
    { node },
  ) {
    yield temporalScheduleActionDataRef({
      id: node.spec.id,
      component: lazyComponent(node, params.loader),
      filter: params.filter,
    });
  },
});

/**
 * Adds a tab to the workflow details page, after Steps, Timeline, Event
 * Groups (when the run has groups), Events and Details.
 *
 * @alpha
 */
export const TemporalWorkflowSectionBlueprint = createExtensionBlueprint({
  kind: 'temporal-workflow-section',
  attachTo: { id: ATTACH_ID, input: 'sections' },
  output: [temporalWorkflowSectionDataRef],
  dataRefs: { section: temporalWorkflowSectionDataRef },
  *factory(
    params: {
      /** Tab label. */
      title: string;
      loader: () => Promise<ComponentType<TemporalWorkflowExtensionProps>>;
      filter?: (workflow: WorkflowDetail) => boolean;
    },
    { node },
  ) {
    if (!params.title.trim()) {
      throw new Error(
        `The workflow section ${node.spec.id} needs a title for its tab`,
      );
    }
    yield temporalWorkflowSectionDataRef({
      id: node.spec.id,
      title: params.title,
      component: lazyComponent(node, params.loader),
      filter: params.filter,
    });
  },
});

/**
 * Registers a {@link TemporalStepExtensionDef} with the Temporal frontend
 * plugin to customize graph nodes, step drawer sections, timeline bars and
 * event group summaries for enriched workflow steps.
 *
 * @alpha
 */
export const TemporalStepExtensionBlueprint = createExtensionBlueprint({
  kind: 'temporal-step-extension',
  attachTo: { id: ATTACH_ID, input: 'stepExtensions' },
  output: [temporalStepExtensionDataRef],
  dataRefs: { stepExtension: temporalStepExtensionDataRef },
  *factory(
    params: {
      extension: TemporalStepExtensionDef;
    },
    { node },
  ) {
    yield temporalStepExtensionDataRef({
      ...params.extension,
      id: params.extension.id || node.spec.id,
    });
  },
});
