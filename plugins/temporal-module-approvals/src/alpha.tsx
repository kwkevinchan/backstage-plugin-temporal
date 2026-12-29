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
import { TemporalStepExtensionBlueprint } from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import { RiCheckboxCircleLine, RiFileList3Line } from '@remixicon/react';
import { temporalApprovalStepExtension } from './components/approvalStepExtension';
import {
  temporalApprovalsRouteRef,
  temporalMyRequestsRouteRef,
} from './routes';

/**
 * New Frontend System entry point of
 * `@kwkevinchan/backstage-plugin-temporal-module-approvals`: registers the
 * standalone `/temporal-approvals` and `/my-requests` pages (with sidebar
 * titles and icons) and the approval step extension on the `temporal` plugin.
 *
 * @packageDocumentation
 */

export { temporalApprovalsTranslationRef } from './translation';

const approvalsRouteRef = convertLegacyRouteRef(temporalApprovalsRouteRef);
const myRequestsRouteRef = convertLegacyRouteRef(temporalMyRequestsRouteRef);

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
 * Standalone `/my-requests` page extension. Its `title` and `icon` list it
 * in the sidebar.
 *
 * @alpha
 */
export const temporalMyRequestsPage = PageBlueprint.make({
  name: 'my-requests',
  params: {
    path: '/my-requests',
    title: 'My Requests',
    icon: <RiFileList3Line size="1em" />,
    routeRef: myRequestsRouteRef,
    loader: () =>
      import('./components/TemporalMyRequestsPage').then(m =>
        compatWrapper(<m.TemporalMyRequestsContent />),
      ),
  },
});

/**
 * Step extension styling approval and rejection signals/updates according to
 * `spec.approval` (`temporal-step-extension:temporal/approvals`).
 *
 * @alpha
 */
export const temporalApprovalStepExtensionBlueprint =
  TemporalStepExtensionBlueprint.make({
    name: 'approvals',
    params: {
      extension: temporalApprovalStepExtension,
    },
  });

/**
 * Frontend module adding the dedicated Temporal approvals page, personal
 * requests overview page, and approval step extension to the `temporal` plugin.
 *
 * @alpha
 */
export default createFrontendModule({
  pluginId: 'temporal',
  extensions: [
    temporalApprovalsPage,
    temporalMyRequestsPage,
    temporalApprovalStepExtensionBlueprint,
  ],
});
