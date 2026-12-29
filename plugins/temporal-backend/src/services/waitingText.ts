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

import type { WorkflowTextMessage } from '@kwkevinchan/backstage-plugin-temporal-common';

type Params = Record<string, string>;

/**
 * What a step can wait for, by code: the English text of each. A frontend
 * finds its translation by the code, so a code keeps its meaning and its
 * parameters.
 */
const WAITING_TEXTS = {
  running: () => 'Running',
  running_attempt: ({ attempt }: Params) => `Running attempt ${attempt}`,
  activity_paused: () => 'Activity is paused',
  retrying: ({ attempt, message }: Params) =>
    `Retrying after attempt ${attempt} failed: ${message}`,
  waiting_for_worker: () => 'Waiting for a worker',
  signaling: ({ workflowId }: Params) => `Signaling ${workflowId}`,
  update_not_accepted: () => 'Update waits to be accepted',
  update_running: () => 'Update handler running',
  starting_child: ({ workflowId }: Params) =>
    `Starting child workflow ${workflowId}`.trim(),
  waiting_for_child: ({ workflowId }: Params) =>
    `Waiting for child workflow ${workflowId}`.trim(),
  waiting_for_attribute: ({ name, value }: Params) =>
    value ? `Waiting for ${name}: ${value}` : `Waiting for ${name}`,
  waiting_for_event: () => 'Waiting for an external event (signal or update)',
};

/** What a step waits for: the English text, and its code and parameters. */
export interface Waiting {
  waitingFor: string;
  waitingForMessage: WorkflowTextMessage;
}

export function waiting(
  code: keyof typeof WAITING_TEXTS,
  params: Params = {},
): Waiting {
  return {
    waitingFor: WAITING_TEXTS[code](params),
    waitingForMessage: Object.keys(params).length ? { code, params } : { code },
  };
}
