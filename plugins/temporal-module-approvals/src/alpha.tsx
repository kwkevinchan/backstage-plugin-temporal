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
} from '@backstage/core-compat-api';
import {
  createFrontendModule,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';
import { RiCheckboxCircleLine } from '@remixicon/react';
import { temporalApprovalsRouteRef } from './routes';

/**
 * New Frontend System entry point of
 * `@kwkevinchan/backstage-plugin-temporal-module-approvals`: registers the
 * standalone `/temporal-approvals` page (with sidebar title and icon) on the
 * `temporal` plugin.
 *
 * @packageDocumentation
 */

const approvalsRouteRef = convertLegacyRouteRef(temporalApprovalsRouteRef);

/**
 * Standalone `/temporal-approvals` page extension. Its `title` and `icon`
 * list it in the sidebar.
 *
 * @alpha
 */
export const temporalApprovalsPage = PageBlueprint.make({
  name: 'approvals',
  params: {
    path: '/temporal-approvals',
    title: 'Approvals',
    icon: <RiCheckboxCircleLine size="1em" />,
    routeRef: approvalsRouteRef,
    loader: () =>
      import('./components/TemporalApprovalsPage').then(m =>
        compatWrapper(<m.TemporalApprovalsContent />),
      ),
  },
});

/**
 * Frontend module adding the dedicated Temporal approvals page to the
 * `temporal` plugin.
 *
 * @alpha
 */
export default createFrontendModule({
  pluginId: 'temporal',
  extensions: [temporalApprovalsPage],
});
