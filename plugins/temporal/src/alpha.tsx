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
  compatWrapper,
  convertLegacyRouteRef,
  convertLegacyRouteRefs,
} from '@backstage/core-compat-api';
import {
  ApiBlueprint,
  configApiRef,
  createExtensionInput,
  createFrontendPlugin,
  discoveryApiRef,
  fetchApiRef,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';
import { RiFlowChart } from '@remixicon/react';
import {
  EntityCardBlueprint,
  EntityContentBlueprint,
} from '@backstage/plugin-catalog-react/alpha';
import {
  getDependsOnTemporalWorkflowRefs,
  isTemporalAvailable,
  isTemporalWorkflowEntity,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  temporalApiRef,
  temporalCodecApiRef,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  temporalWorkflowActionDataRef,
  temporalWorkflowExtensionsApiRef,
  temporalWorkflowListActionDataRef,
  temporalScheduleActionDataRef,
  temporalStepExtensionDataRef,
  temporalWorkflowSectionDataRef,
} from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import { TemporalClient, TemporalCodecClient } from './api';
import { entityContentRouteRef, rootRouteRef } from './routes';
import {
  temporalScheduleControlsAction,
  temporalStartWorkflowListAction,
  temporalWorkflowControlsAction,
} from './control/alpha';

/**
 * Entry point for the new frontend system: the plugin (default export), with
 * its extensions (including the operations that change workflows, shown
 * unless `temporal.control.enabled` is false), and
 * `TemporalControlActionBlueprint` for buttons of custom backend actions.
 * The other frontend extension blueprints (`TemporalWorkflowActionBlueprint`,
 * `TemporalWorkflowListActionBlueprint`, `TemporalScheduleActionBlueprint`,
 * `TemporalWorkflowSectionBlueprint`, `TemporalStepExtensionBlueprint`) live
 * in `@kwkevinchan/backstage-plugin-temporal-react/alpha`. The extensions of
 * the plugin are not exported by name; an app reaches them with
 * `getExtension()` and `withOverrides()` of the plugin.
 *
 * @packageDocumentation
 */

export { TemporalControlActionBlueprint } from './control/alpha';
export { temporalTranslationRef } from './translation';

const temporalApi = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: temporalApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: ({ discoveryApi, fetchApi }) =>
        new TemporalClient({ discoveryApi, fetchApi }),
    }),
});

const temporalCodecApi = ApiBlueprint.make({
  name: 'codec',
  params: defineParams =>
    defineParams({
      api: temporalCodecApiRef,
      deps: { configApi: configApiRef },
      factory: ({ configApi }) => new TemporalCodecClient({ configApi }),
    }),
});

/**
 * Shared mount point of workflow actions, list actions, schedule actions,
 * sections and step extensions (`api:temporal/workflow-extensions`).
 * Extensions of `TemporalWorkflowActionBlueprint`,
 * `TemporalWorkflowListActionBlueprint`, `TemporalScheduleActionBlueprint`,
 * `TemporalWorkflowSectionBlueprint` and `TemporalStepExtensionBlueprint`
 * attach to its inputs; the entity tab and the Temporal page both show
 * them.
 */
const temporalWorkflowExtensionsApi = ApiBlueprint.makeWithOverrides({
  name: 'workflow-extensions',
  inputs: {
    actions: createExtensionInput([temporalWorkflowActionDataRef]),
    sections: createExtensionInput([temporalWorkflowSectionDataRef]),
    listActions: createExtensionInput([temporalWorkflowListActionDataRef]),
    scheduleActions: createExtensionInput([temporalScheduleActionDataRef]),
    stepExtensions: createExtensionInput([temporalStepExtensionDataRef]),
  },
  factory(originalFactory, { inputs }) {
    const actions = inputs.actions.map(i =>
      i.get(temporalWorkflowActionDataRef),
    );
    const sections = inputs.sections.map(i =>
      i.get(temporalWorkflowSectionDataRef),
    );
    const listActions = inputs.listActions.map(i =>
      i.get(temporalWorkflowListActionDataRef),
    );
    const scheduleActions = inputs.scheduleActions.map(i =>
      i.get(temporalScheduleActionDataRef),
    );
    const stepExtensions = inputs.stepExtensions.map(i =>
      i.get(temporalStepExtensionDataRef),
    );
    return originalFactory(defineParams =>
      defineParams({
        api: temporalWorkflowExtensionsApiRef,
        deps: {},
        factory: () => ({
          getActions: () => actions,
          getSections: () => sections,
          getListActions: () => listActions,
          getScheduleActions: () => scheduleActions,
          getStepExtensions: () => stepExtensions,
        }),
      }),
    );
  },
});

/**
 * Entity tab. Workflow actions and sections come from
 * {@link temporalWorkflowExtensionsApi}.
 */
const temporalEntityContent = EntityContentBlueprint.make({
  params: {
    path: 'temporal',
    title: 'Temporal',
    routeRef: convertLegacyRouteRef(entityContentRouteRef),
    filter: isTemporalAvailable,
    loader: () =>
      import('./components/EntityTemporalContent').then(m =>
        compatWrapper(<m.EntityTemporalContentPage />),
      ),
  },
});

/**
 * Temporal page on `/temporal`. Its title and icon make the app list it in
 * the sidebar. Workflow actions and sections come from
 * {@link temporalWorkflowExtensionsApi}, as on the entity tab.
 */
const temporalPage = PageBlueprint.make({
  params: {
    path: '/temporal',
    title: 'Temporal',
    icon: <RiFlowChart size="1em" />,
    routeRef: convertLegacyRouteRef(rootRouteRef),
    loader: () =>
      import('./components/TemporalPage').then(m =>
        compatWrapper(<m.TemporalPageInContainer />),
      ),
  },
});

/**
 * Summary card on the overview of `TemporalWorkflow` entities.
 */
const temporalWorkflowSummaryCard = EntityCardBlueprint.make({
  name: 'workflow-summary',
  params: {
    filter: isTemporalWorkflowEntity,
    loader: () =>
      import('./components/TemporalWorkflowSummaryCard').then(m =>
        compatWrapper(<m.TemporalWorkflowSummaryCard />),
      ),
  },
});

/**
 * Card with the `TemporalWorkflow` entities an entity depends on, on the
 * overview of entities that have any.
 */
const temporalRelatedWorkflowsCard = EntityCardBlueprint.make({
  name: 'related-workflows',
  params: {
    filter: entity => getDependsOnTemporalWorkflowRefs(entity).length > 0,
    loader: () =>
      import('./components/TemporalRelatedWorkflowsCard').then(m =>
        compatWrapper(<m.TemporalRelatedWorkflowsCard />),
      ),
  },
});

/**
 * The Temporal plugin for the new frontend system, with the operations that
 * change workflows.
 *
 * @alpha
 */
export default createFrontendPlugin({
  pluginId: 'temporal',
  title: 'Temporal',
  icon: <RiFlowChart size="1em" />,
  info: {
    packageJson: () => import('../package.json'),
  },
  extensions: [
    temporalApi,
    temporalCodecApi,
    temporalWorkflowExtensionsApi,
    temporalPage,
    temporalEntityContent,
    temporalWorkflowSummaryCard,
    temporalRelatedWorkflowsCard,
    temporalWorkflowControlsAction,
    temporalStartWorkflowListAction,
    temporalScheduleControlsAction,
  ],
  routes: convertLegacyRouteRefs({
    root: rootRouteRef,
    entityContent: entityContentRouteRef,
  }),
});
