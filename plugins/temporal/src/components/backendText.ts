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

import type {
  WorkflowGraphNode,
  WorkflowGraphResponse,
  WorkflowTextMessage,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import type { TemporalTranslate } from '../translation';

type Params = Record<string, string>;

/** The texts of the backend that have a translation, by their code. */
const BY_CODE = new Map<
  string,
  (t: TemporalTranslate, params: Params) => string
>([
  ['running', t => t('waiting.running')],
  [
    'running_attempt',
    (t, { attempt }) => t('waiting.runningAttempt', { attempt }),
  ],
  ['activity_paused', t => t('waiting.activityPaused')],
  [
    'retrying',
    (t, { attempt, message }) => t('waiting.retrying', { attempt, message }),
  ],
  ['waiting_for_worker', t => t('waiting.forWorker')],
  ['signaling', (t, { workflowId }) => t('waiting.signaling', { workflowId })],
  ['update_not_accepted', t => t('waiting.updateNotAccepted')],
  ['update_running', t => t('waiting.updateRunning')],
  [
    'starting_child',
    (t, { workflowId }) => t('waiting.startingChild', { workflowId }),
  ],
  [
    'waiting_for_child',
    (t, { workflowId }) => t('waiting.forChild', { workflowId }),
  ],
  [
    'waiting_for_attribute',
    (t, { name, value }) =>
      value
        ? t('waiting.forAttributeValue', { name, value })
        : t('waiting.forAttribute', { name }),
  ],
  ['waiting_for_event', t => t('waiting.forEvent')],
  ['history_long', t => t('current.historyLong')],
  [
    'workflow_task_failing',
    (t, { message }) => t('current.workflowTaskFailing', { message }),
  ],
  ['failed_at', (t, { step }) => t('current.failedAt', { step })],
]);

function translate(
  t: TemporalTranslate,
  message: WorkflowTextMessage | undefined,
): string | undefined {
  if (!message) return undefined;
  return BY_CODE.get(message.code)?.(t, message.params ?? {}).trim();
}

/**
 * What a step waits for, in the language of the user. A text without a code,
 * or with a code of a newer backend, stays in English.
 */
export function waitingText(
  t: TemporalTranslate,
  node: Pick<WorkflowGraphNode, 'waitingFor' | 'waitingForMessage'>,
): string | undefined {
  return translate(t, node.waitingForMessage) ?? node.waitingFor;
}

/**
 * Where a run is now, in the language of the user. When a part of it has no
 * translation, the whole text stays in English.
 *
 * @alpha
 */
export function currentText(
  t: TemporalTranslate,
  state: Pick<
    WorkflowGraphResponse,
    'current' | 'currentMessages' | 'currentMore'
  >,
): string | undefined {
  if (!state.currentMessages?.length) return state.current;
  const parts: string[] = [];
  for (const { step, message } of state.currentMessages) {
    const text = translate(t, message);
    if (message && text === undefined) return state.current;
    if (step && text) parts.push(t('current.step', { step, text }));
    else parts.push(step ?? text ?? '');
  }
  const list = parts.join(t('current.separator'));
  return state.currentMore
    ? t('current.more', { list, number: String(state.currentMore) })
    : list;
}
