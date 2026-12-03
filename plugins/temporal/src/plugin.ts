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
  configApiRef,
  createApiFactory,
  createComponentExtension,
  createPlugin,
  createRoutableExtension,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/core-plugin-api';
import {
  temporalApiRef,
  temporalCodecApiRef,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import { TemporalClient, TemporalCodecClient } from './api';
import { entityContentRouteRef, rootRouteRef } from './routes';
import type {
  EntityTemporalContentProps,
  TemporalPageProps,
} from './components';

/**
 * The Temporal plugin for the legacy frontend system.
 *
 * @public
 */
export const temporalPlugin = createPlugin({
  id: 'temporal',
  apis: [
    createApiFactory({
      api: temporalApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: ({ discoveryApi, fetchApi }) =>
        new TemporalClient({ discoveryApi, fetchApi }),
    }),
    createApiFactory({
      api: temporalCodecApiRef,
      deps: { configApi: configApiRef },
      factory: ({ configApi }) => new TemporalCodecClient({ configApi }),
    }),
  ],
  routes: {
    root: rootRouteRef,
    entityContent: entityContentRouteRef,
  },
});

/**
 * Entity tab with the entity's Temporal workflows and the workflow details,
 * with the operations that change workflows (unless
 * `temporal.control.enabled` is false). Pass `workflowActions` and
 * `workflowSections` to extend the details page, `workflowListActions` to
 * add controls above the workflow list and `scheduleActions` to add
 * controls to each schedule.
 *
 * @public
 */
export const EntityTemporalContent: (
  props: EntityTemporalContentProps,
) => JSX.Element = temporalPlugin.provide(
  createRoutableExtension({
    name: 'EntityTemporalContent',
    component: () =>
      import('./components/EntityTemporalContent').then(
        m => m.LegacyEntityTemporalContentPage,
      ),
    mountPoint: entityContentRouteRef,
  }),
);

/**
 * Temporal page with two tabs. Workflows, the default tab, lists the
 * `TemporalWorkflow` entities with the numbers of their runs; it needs the
 * `temporal.workflow.read` permission on the entities. Executions lists
 * every run of the default namespace, with filters, and the schedules; it
 * needs the `temporal.workflow.list` permission. The page also has the
 * workflow details, with the operations that change workflows (unless
 * `temporal.control.enabled` is false). Mount it on `/temporal` and add a
 * sidebar item.
 *
 * @public
 */
export const TemporalPage: (props: TemporalPageProps) => JSX.Element =
  temporalPlugin.provide(
    createRoutableExtension({
      name: 'TemporalPage',
      component: () =>
        import('./components/TemporalPage').then(m => m.TemporalPageWithHeader),
      mountPoint: rootRouteRef,
    }),
  );

/**
 * Card with the workflow type, task queue, namespace, owner, system and users
 * of a `TemporalWorkflow` entity, with a link to the Temporal UI.
 *
 * @public
 */
export const EntityTemporalWorkflowSummaryCard: () => JSX.Element =
  temporalPlugin.provide(
    createComponentExtension({
      name: 'EntityTemporalWorkflowSummaryCard',
      component: {
        lazy: () =>
          import('./components/TemporalWorkflowSummaryCard').then(
            m => m.TemporalWorkflowSummaryCard,
          ),
      },
    }),
  );

/**
 * Card with the `TemporalWorkflow` entities an entity depends on.
 *
 * @public
 */
export const EntityTemporalRelatedWorkflowsCard: () => JSX.Element =
  temporalPlugin.provide(
    createComponentExtension({
      name: 'EntityTemporalRelatedWorkflowsCard',
      component: {
        lazy: () =>
          import('./components/TemporalRelatedWorkflowsCard').then(
            m => m.TemporalRelatedWorkflowsCard,
          ),
      },
    }),
  );
