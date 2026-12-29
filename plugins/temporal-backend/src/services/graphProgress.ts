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

import type { JsonObject } from '@backstage/types';
import type {
  WorkflowCurrentMessage,
  WorkflowFailure,
  WorkflowGraphNode,
  WorkflowNodeKind,
  WorkflowProgressResponse,
  WorkflowStatus,
  WorkflowTextMessage,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { failureFromCloseEvent, MAX_CAUSE_DEPTH } from './convert';
import {
  pendingActivityState,
  readSteps,
  Step,
  Steps,
  StepsOptions,
} from './graphSteps';
import { waiting, type Waiting } from './waitingText';
import {
  CLOSED_WITH_FAILURE,
  FAILED_STATUSES,
  OPEN_STATUSES,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

/*
 * Where a run is, from its steps: how many are done, and a text of what it
 * waits for or where it failed. The graph and the progress of a run in a
 * list both read it here, so that they tell the same.
 */

type Json = any;

/** Node kinds that count as steps in the progress. */
export const STEP_KINDS = new Set<WorkflowNodeKind>([
  'activity',
  'timer',
  'childWorkflow',
  'update',
  'signalSent',
]);

export interface ProgressOptions extends StepsOptions {
  /** Status of the run from describe. */
  status: WorkflowStatus;
  /** True when the history was not read to its end. */
  truncated: boolean;
  /** Search attributes from describe, for the waiting hint. */
  searchAttributes?: JsonObject;
  /** Failure of the closed run from describe, when the history is cut. */
  failure?: WorkflowFailure;
  /**
   * The close event of the run (protobuf JSON), when the history is cut
   * before it: the summary reads the failure from it.
   */
  closeEvent?: Json;
}

/**
 * What the waiting step waits for, from search attributes like
 * `ApprovalPending: true` ("Waiting for approval"). Any attribute whose
 * name ends with `Pending` and whose value is true or a non-empty string
 * counts.
 */
export function waitingHint(
  searchAttributes: JsonObject | undefined,
): Waiting | undefined {
  for (const [name, raw] of Object.entries(searchAttributes ?? {})) {
    const match = /^(.+?)_?Pending$/i.exec(name);
    if (!match) continue;
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value !== true && !(typeof value === 'string' && value !== '')) {
      continue;
    }
    const words = match[1]
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .trim()
      .toLocaleLowerCase('en-US');
    if (!words) continue;
    return waiting(
      'waiting_for_attribute',
      typeof value === 'string' ? { name: words, value } : { name: words },
    );
  }
  return undefined;
}

/** What the failure of a close event says, and the step it points at. */
interface CloseFailure {
  message: string;
  /**
   * The activity (by scheduled event ID) or child workflow (by initiated
   * event ID) whose failure is in the cause chain, nearest to the top.
   */
  step?: { kind: 'activity' | 'childWorkflow'; eventId: string; name: string };
}

/**
 * Reads the failure of a close event (protobuf JSON): its message and the
 * first activity or child workflow in its cause chain. A child workflow
 * ends the walk, since the event IDs below it are of the child's history.
 * Undefined when the event is not a failed, timed out or terminated close.
 */
function closeFailureOf(event: Json): CloseFailure | undefined {
  const failure = failureFromCloseEvent(event);
  if (!failure) return undefined;
  let cause: Json = event.workflowExecutionFailedEventAttributes?.failure;
  for (let depth = 0; cause && depth <= MAX_CAUSE_DEPTH; depth += 1) {
    const activity = cause.activityFailureInfo;
    if (activity) {
      return {
        message: failure.message,
        step: {
          kind: 'activity',
          eventId: String(activity.scheduledEventId ?? ''),
          name: activity.activityType?.name ?? '',
        },
      };
    }
    const child = cause.childWorkflowExecutionFailureInfo;
    if (child) {
      return {
        message: failure.message,
        step: {
          kind: 'childWorkflow',
          eventId: String(child.initiatedEventId ?? ''),
          name: child.workflowType?.name ?? '',
        },
      };
    }
    cause = cause.cause;
  }
  return { message: failure.message };
}

/** Where a run is, and the steps that tell it. */
export interface RunState {
  /** The steps that are shown: every step that is not internal. */
  visible: Step[];
  completedSteps: number;
  totalSteps: number;
  current?: string;
  currentMessages?: WorkflowCurrentMessage[];
  currentMore?: number;
  currentDeadline?: WorkflowGraphNode['deadline'];
}

/**
 * Reads where the run is from its steps. A running run with nothing open
 * gets a `waiting` step, added to `steps.nodes`; a lone open timer of a run
 * with a waiting hint becomes the time limit of that wait.
 */
export function readRunState(steps: Steps, options: ProgressOptions): RunState {
  const { nodes } = steps;
  const visible = nodes.filter(n => !n.internal);
  // A running workflow with nothing open waits for something outside.
  const running = options.status === 'Running';
  const open = visible.filter(
    n => n.last === undefined && OPEN_STATUSES.has(n.status),
  );
  const hint = running ? waitingHint(options.searchAttributes) : undefined;
  // A wait with a time limit, like `condition(fn, '24h')`, leaves only a
  // timer open. With a waiting hint, the timer is the time limit of that
  // wait: the hint is what the run waits for. With more timers open, which
  // one is the wait is unknown, so each stays a plain timer.
  if (hint && open.length === 1 && open[0].kind === 'timer') {
    const timer = open[0];
    Object.assign(timer, hint);
    if (timer.deadline) timer.deadline.kind = 'timeout';
  }
  const latest = visible.reduce<Step | undefined>(
    (found, n) => (!found || n.first > found.first ? n : found),
    undefined,
  );
  const blockedByTask =
    latest?.kind === 'workflowTask' && latest.status === 'Failed';
  if (running && !options.truncated && open.length === 0 && !blockedByTask) {
    const node: Step = {
      id: 'waiting',
      kind: 'waiting',
      name: 'Waiting',
      status: 'Waiting',
      ...(hint ?? waiting('waiting_for_event')),
      events: [],
      first: steps.lastEventId + 0.5,
    };
    nodes.push(node);
    visible.push(node);
  }

  const counted = visible.filter(n => STEP_KINDS.has(n.kind));
  const current = currentStep(visible, options, steps.closeEvent);
  return {
    visible,
    completedSteps: counted.filter(n => n.status === 'Completed').length,
    totalSteps: counted.length,
    current: current.text,
    currentMessages: current.messages,
    currentMore: current.more,
    currentDeadline: current.deadline,
  };
}

/**
 * Completed steps and the current step of a run, from its events (protobuf
 * JSON, oldest first): the numbers and texts of its graph, without the
 * payloads, event groups, model calls and arrows of the graph.
 */
export function buildWorkflowProgress(
  events: Json[],
  options: ProgressOptions,
): WorkflowProgressResponse {
  const state = readRunState(
    readSteps(events, options, { details: false }),
    options,
  );
  const progress: WorkflowProgressResponse = {
    status: options.status,
    completedSteps: state.completedSteps,
    totalSteps: state.totalSteps,
    truncated: options.truncated,
  };
  if (state.current) progress.current = state.current;
  if (state.currentMessages) progress.currentMessages = state.currentMessages;
  if (state.currentMore) progress.currentMore = state.currentMore;
  if (state.currentDeadline) progress.currentDeadline = state.currentDeadline;
  return progress;
}

/** The `current` text of a run, and the parts to translate it by. */
interface CurrentText {
  text?: string;
  messages?: WorkflowCurrentMessage[];
  more?: number;
}

/** One open step in `current`: its text, and the part for a translation. */
interface OpenStepText {
  text: string;
  message?: WorkflowCurrentMessage;
}

/** What the open step in `current` waits for, in words. */
function openStepText(node: Step): OpenStepText {
  const message = node.waitingForMessage;
  if (node.waitingFor) {
    if (node.kind === 'waiting' || node.deadline?.kind === 'timeout') {
      return { text: node.waitingFor, message: message && { message } };
    }
  }
  if (node.kind === 'timer') {
    return { text: node.name, message: { step: node.name } };
  }
  return {
    text: `${node.name}: ${node.waitingFor ?? node.status}`,
    message: message && { step: node.name, message },
  };
}

function currentStep(
  nodes: Step[],
  options: ProgressOptions,
  closeEvent: Json,
): CurrentText & { deadline?: WorkflowGraphNode['deadline'] } {
  // A cut history ends early: its open steps may have closed since.
  const open = nodes.filter(
    n =>
      options.status === 'Running' &&
      !options.truncated &&
      ((n.last === undefined && OPEN_STATUSES.has(n.status)) ||
        n.kind === 'waiting'),
  );
  return {
    ...currentText(nodes, options, closeEvent),
    deadline: open.length === 1 ? open[0].deadline : undefined,
  };
}

/** Texts of the first two open steps, and how many more there are. */
function listText(steps: OpenStepText[]): CurrentText {
  const listed = steps.slice(0, 2);
  const more = steps.length - listed.length;
  const messages = listed.flatMap(step => step.message ?? []);
  return {
    text: `${listed.map(step => step.text).join('; ')}${
      more ? ` (+${more} more)` : ''
    }`,
    // A list with a part missing would not say what the text says.
    ...(messages.length === listed.length
      ? { messages, more: more || undefined }
      : {}),
  };
}

/** A text about the run as a whole, with its code. */
function runText(
  text: string,
  code: string,
  params?: WorkflowTextMessage['params'],
): CurrentText {
  return {
    text,
    messages: [{ message: params ? { code, params } : { code } }],
  };
}

const failedAt = (step: string) =>
  runText(`Failed at ${step}`, 'failed_at', { step });

function currentText(
  nodes: Step[],
  options: ProgressOptions,
  closeEvent: Json,
): CurrentText {
  if (options.status === 'Paused') return { text: 'Paused' };
  if (options.status === 'Running') {
    if (options.truncated) {
      // The history read stops at the start; describe has what runs now.
      const pending = options.pendingActivities ?? [];
      if (pending.length === 0) {
        return runText('History is long; showing the start', 'history_long');
      }
      return listText(
        pending.map(p => {
          const { waitingFor, waitingForMessage } =
            pendingActivityState(p).waiting;
          return {
            text: `${p.activityType}: ${waitingFor}`,
            message: { step: p.activityType, message: waitingForMessage },
          };
        }),
      );
    }
    const open = nodes.filter(
      n =>
        (n.last === undefined && OPEN_STATUSES.has(n.status)) ||
        n.kind === 'waiting',
    );
    const failedTask = [...nodes]
      .reverse()
      .find(n => n.kind === 'workflowTask' && n.status === 'Failed');
    if (failedTask && open.length === 0) {
      const message = failedTask.failure?.message ?? '';
      return runText(
        `Workflow task failing: ${message}`.trim(),
        'workflow_task_failing',
        { message },
      );
    }
    if (open.length === 0) return {};
    return listText(open.map(openStepText));
  }
  if (options.status === 'ContinuedAsNew') return { text: 'Continued as new' };
  if (CLOSED_WITH_FAILURE.includes(options.status)) {
    // The close event's cause chain tells which step the run failed at; a
    // failure caught earlier in the run is not the reason.
    const closeFailure = closeFailureOf(closeEvent ?? options.closeEvent);
    if (closeFailure) {
      const { step } = closeFailure;
      if (step) {
        const id = `${step.kind === 'activity' ? 'activity' : 'child'}-${
          step.eventId
        }`;
        const name = nodes.find(n => n.id === id)?.name || step.name;
        if (name) return failedAt(name);
      }
      if (closeFailure.message) return { text: closeFailure.message };
    }
    // A cut history has only the start: describe has the failure.
    if (options.truncated && options.failure) {
      return { text: options.failure.message };
    }
    const failed = [...nodes]
      .reverse()
      .find(n => n.kind !== 'workflowClosed' && FAILED_STATUSES.has(n.status));
    if (failed) return failedAt(failed.name);
    const end = nodes.find(n => n.kind === 'workflowClosed');
    return { text: end?.failure?.message ?? options.failure?.message };
  }
  return {};
}
