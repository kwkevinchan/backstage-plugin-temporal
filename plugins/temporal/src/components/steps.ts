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
  WorkflowNodeKind,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  isLocalActivityMarker,
  OPEN_STATUSES,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import type { TemporalTranslate } from '../translation';
import { waitingText } from './backendText';
import { deadlineText, formatDuration } from './format';

const KIND_LABELS: Record<WorkflowNodeKind, string> = {
  workflowStarted: 'Start',
  workflowClosed: 'End',
  activity: 'Activity',
  timer: 'Timer',
  signal: 'Signal',
  signalSent: 'Signal sent',
  update: 'Update',
  childWorkflow: 'Child workflow',
  marker: 'Marker',
  cancelRequest: 'Cancel request',
  waiting: 'Waiting',
  workflowTask: 'Workflow task',
  event: 'Event',
};

export function kindLabel(kind: WorkflowNodeKind): string {
  return KIND_LABELS[kind] ?? kind;
}

/**
 * Markers that are not steps of their own: side effects, version and patch
 * markers. They are left out of the graph and the step list by default.
 * Local activities are recorded as markers too, but count as steps.
 */
export function isMarkerStep(node: WorkflowGraphNode): boolean {
  if (node.kind !== 'marker') return false;
  const name = node.details?.markerName;
  return !isLocalActivityMarker(typeof name === 'string' ? name : node.name);
}

/**
 * True for steps that are not closed yet.
 *
 * @alpha
 */
export function isOpenStep(node: WorkflowGraphNode): boolean {
  return OPEN_STATUSES.has(node.status);
}

/**
 * What a step box knows besides the step.
 *
 * @alpha
 */
export interface StepTextOptions {
  /**
   * Number of the run that follows (`runChain.index + 1`), for the end of a
   * run that continued as new.
   */
  nextRun?: number;
}

/**
 * Second line of a step: what it waits for, or its duration.
 *
 * @alpha
 */
export function stepSubtitle(
  t: TemporalTranslate,
  node: WorkflowGraphNode,
  now: number = Date.now(),
  options: StepTextOptions = {},
): string {
  if (isOpenStep(node) && (node.waitingFor || node.deadline)) {
    const deadline = node.deadline ? deadlineText(t, node.deadline, now) : '';
    const text = [waitingText(t, node), deadline].filter(Boolean).join(' · ');
    return text.charAt(0).toLocaleUpperCase('en-US') + text.slice(1);
  }
  if (node.failure) return node.failure.message;
  if (node.kind === 'workflowStarted' || node.kind === 'workflowClosed') {
    if (node.status !== 'ContinuedAsNew' || !node.workflow?.runId) return '';
    return options.nextRun
      ? t('step.continuesInRun', { run: String(options.nextRun) })
      : t('step.continuesInNewRun');
  }
  const duration =
    node.startTime && node.endTime && node.startTime !== node.endTime
      ? formatDuration(node.startTime, node.endTime)
      : '';
  return [kindLabel(node.kind), duration].filter(Boolean).join(' · ');
}

/**
 * Title and subtitle of a step box. A timer that is the time limit of a
 * wait is titled with what the run waits for, and its subtitle says when
 * the wait times out.
 */
export function stepBoxText(
  t: TemporalTranslate,
  node: WorkflowGraphNode,
  now: number = Date.now(),
  options: StepTextOptions = {},
): { title: string; subtitle: string } {
  const waitingFor = waitingText(t, node);
  if (isOpenStep(node) && node.deadline?.kind === 'timeout' && waitingFor) {
    const left = deadlineText(t, node.deadline, now);
    return {
      title: waitingFor,
      subtitle: [
        left.charAt(0).toLocaleUpperCase('en-US') + left.slice(1),
        node.name,
      ]
        .filter(Boolean)
        .join(' · '),
    };
  }
  const subtitle = stepSubtitle(t, node, now, options);
  // A summary from the workflow reads better than the activity type; the
  // type stays in the subtitle.
  if (node.summary) {
    return {
      title: node.summary,
      subtitle: [node.name, subtitle].filter(Boolean).join(' · '),
    };
  }
  return { title: node.name, subtitle };
}

/** Retries of an activity, as `×3` for the third attempt. */
export function retryBadge(node: WorkflowGraphNode): string | undefined {
  return node.attempt && node.attempt > 1 ? `×${node.attempt}` : undefined;
}
