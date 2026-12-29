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

import type { TemporalTranslate } from '../translation';

type Params = Record<string, string>;

/** The errors that have a translation, by their code. */
const BY_CODE = new Map<
  string,
  (t: TemporalTranslate, params: Params) => string
>([
  ['backend_missing', t => t('error.backendMissing')],
  ['operation_not_served', t => t('error.operationNotServed')],
  ['not_found', t => t('error.notFound')],
  ['request_invalid', t => t('error.requestInvalid')],
  ['already_exists', t => t('error.alreadyExists')],
  ['wrong_state', t => t('error.wrongState')],
  ['not_reachable', t => t('error.notReachable')],
  ['deadline_exceeded', t => t('error.deadlineExceeded')],
  ['rate_limited', t => t('error.rateLimited')],
  ['credentials_refused', t => t('error.credentialsRefused')],
  ['no_worker', t => t('error.noWorker')],
  ['query_failed', t => t('error.queryFailed')],
  ['query_rejected', t => t('error.queryRejected')],
  ['update_timeout', t => t('error.updateTimeout')],
  ['pause_not_supported', t => t('error.pauseNotSupported')],
  [
    'workflow_not_running',
    (t, { workflowId, status }) =>
      t('error.workflowNotRunning', { workflowId, status }),
  ],
  [
    'workflow_still_running',
    (t, { workflowId }) => t('error.workflowStillRunning', { workflowId }),
  ],
  [
    'workflow_paused_not_ended',
    (t, { workflowId }) => t('error.workflowPausedNotEnded', { workflowId }),
  ],
  [
    'workflow_paused_no_updates',
    (t, { workflowId }) => t('error.workflowPausedNoUpdates', { workflowId }),
  ],
  [
    'workflow_paused_no_queries',
    (t, { workflowId }) => t('error.workflowPausedNoQueries', { workflowId }),
  ],
  [
    'workflow_not_paused',
    (t, { workflowId, status }) =>
      t('error.workflowNotPaused', { workflowId, status }),
  ],
  [
    'workflow_already_ended',
    (t, { workflowId }) => t('error.workflowAlreadyEnded', { workflowId }),
  ],
  [
    'workflow_other_chain',
    (t, { workflowId }) => t('error.workflowOtherChain', { workflowId }),
  ],
]);

/**
 * What an error says: its translation when it has a code with one, else the
 * message of the backend, else its own message. An error of the backend has
 * its code in the `cause`, one that the frontend makes has its own.
 */
export function describeError(t: TemporalTranslate, error: Error): string {
  const { cause } = error as { cause?: unknown };
  for (const source of [error, cause]) {
    const { code, params } = (source ?? {}) as {
      code?: string;
      params?: Params;
    };
    const translate = code ? BY_CODE.get(code) : undefined;
    if (translate) return translate(t, params ?? {});
  }
  const causeMessage =
    cause &&
    typeof cause === 'object' &&
    'message' in cause &&
    typeof cause.message === 'string'
      ? cause.message
      : undefined;
  if (causeMessage && !causeMessage.startsWith('Request failed with status ')) {
    return causeMessage;
  }
  return error.message;
}
