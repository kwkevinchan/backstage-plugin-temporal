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
  createTranslationRef,
  type TranslationFunction,
} from '@backstage/frontend-plugin-api';

/**
 * The sentences of the approval pages, in English and Traditional
 * Chinese (`zh-TW`). Short labels are always in English and not in here.
 *
 * @alpha
 */
export const temporalApprovalsTranslationRef = createTranslationRef({
  id: 'plugin.temporal-module-approvals',
  messages: {
    approvalDrawer: {
      ambiguous:
        'More than one TemporalWorkflow entity describes this workflow, so it cannot be approved here. Open the workflow graph.',
      sends:
        'Sends {{kind}} {{name}}. Entity: {{entityRef}}. Fixed arguments: {{args}}',
      controlsDisabled:
        'Workflow controls are disabled (temporal.control.enabled is false).',
      notConfigured:
        'This workflow type does not configure spec.approval. Open the workflow graph to send signals or updates.',
      sent: '{{label}} sent for {{workflowId}}.',
      sentApproval: 'Approval sent for {{workflowId}}.',
      sentRejection: 'Rejection sent for {{workflowId}}.',
      sentResponse: 'Response sent for {{workflowId}}.',
    },
    approvalsPage: {
      attributesError: 'Some approval search attributes could not be listed.',
      empty: 'No workflows are waiting for approval.',
      search: 'Search workflow ID, type, initiator, or approver',
      truncated: 'Showing only the first {{max}} pending workflows.',
    },
    myRequestsPage: {
      approvalsEmpty: 'No workflows are waiting for your approval.',
      attributesError:
        'Some approval search attributes could not be listed: {{message}}',
      empty: 'No matching requests found.',
      entitiesError: 'Could not load TemporalWorkflow entities: {{message}}',
      search: 'Search request name, status, or stage',
      searchApprovals: 'Search workflow ID, type, initiator, or approver',
      sourcesError: 'Some request sources could not be loaded.',
      tasksError: 'Could not load Scaffolder tasks: {{message}}',
      workflowsError: 'Could not load Temporal workflows: {{message}}',
    },
    pendingApprovalsCard: {
      attributesError: 'Could not list: {{attributes}}.',
      empty: 'No pending approvals in {{namespace}}.',
    },
  },
  translations: {
    'zh-TW': () => import('./translations/zh-TW'),
  },
});

/** Gives the sentences of {@link temporalApprovalsTranslationRef}. */
export type Translate = TranslationFunction<
  typeof temporalApprovalsTranslationRef.T
>;
