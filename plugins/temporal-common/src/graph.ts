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
import type { WorkflowEventGroup } from './eventGroups';
import type { DecodedPayload, WorkflowFailure, WorkflowStatus } from './types';

/**
 * Kind of a step in the workflow graph.
 *
 * - `workflowStarted`, `workflowClosed`: start and end of the run
 *   (`workflowClosed` covers completed, failed, timed out, canceled,
 *   terminated and continued as new).
 * - `activity`: one activity from scheduling to its result, with retries.
 * - `timer`, `signal` (received), `signalSent`, `update`, `childWorkflow`,
 *   `marker` (for example local activities), `cancelRequest`.
 * - `waiting`: what a running workflow waits for, derived and not an event.
 * - `workflowTask`: one workflow task, an internal step hidden by default.
 * - `event`: any other event, hidden by default.
 *
 * @public
 */
export type WorkflowNodeKind =
  | 'workflowStarted'
  | 'workflowClosed'
  | 'activity'
  | 'timer'
  | 'signal'
  | 'signalSent'
  | 'update'
  | 'childWorkflow'
  | 'marker'
  | 'cancelRequest'
  | 'waiting'
  | 'workflowTask'
  | 'event';

/**
 * Status of one step in the workflow graph.
 *
 * @public
 */
export type WorkflowNodeStatus =
  | 'Scheduled'
  | 'Running'
  | 'Retrying'
  | 'Waiting'
  | 'Completed'
  | 'Failed'
  | 'TimedOut'
  | 'Canceled'
  | 'Terminated'
  | 'Rejected'
  | 'ContinuedAsNew';

/**
 * One history event that belongs to a step.
 *
 * @public
 */
export interface WorkflowNodeEvent {
  eventId: string;
  eventType: string;
  eventTime?: string;
}

/**
 * One attempt of an activity. Temporal records only the last attempt and
 * the failure of the attempt before it in the history; attempts in between
 * are not listed.
 *
 * @public
 */
export interface WorkflowNodeAttempt {
  attempt: number;
  status: WorkflowNodeStatus;
  startedTime?: string;
  failure?: WorkflowFailure;
}

/**
 * When an open timer fires.
 *
 * @public
 */
export interface WorkflowDeadline {
  /** ISO 8601 timestamp. */
  time: string;
  /** `fires`: a plain timer; `timeout`: the time limit of a wait. */
  kind: 'fires' | 'timeout';
}

/**
 * The run's place among the runs of a workflow ID that continues as new.
 *
 * @public
 */
export interface WorkflowRunChain {
  /** The run this one continued from. */
  previousRunId?: string;
  /** The run this one continued as. */
  nextRunId?: string;
  /** Position of the run among the runs of the workflow ID, from 1. */
  index?: number;
  /** Runs of the workflow ID. */
  total?: number;
}

/**
 * A text of the backend as a code and parameters, so that a frontend can
 * translate it. The English text is always next to it, for a frontend that
 * does not know the code.
 *
 * @public
 */
export interface WorkflowTextMessage {
  code: string;
  /** What the text says besides the code, as the workflow or the user wrote it. */
  params?: Record<string, string>;
}

/**
 * One part of the `current` text: an open step and what it waits for, or a
 * message about the run as a whole.
 *
 * @public
 */
export interface WorkflowCurrentMessage {
  /** Name of the step, when the text starts with it. */
  step?: string;
  /** Left out for a step that is told by its name alone, like a timer. */
  message?: WorkflowTextMessage;
}

/**
 * One step of a workflow run: the events of one activity, timer, signal,
 * update or child workflow grouped together.
 *
 * @public
 */
export interface WorkflowGraphNode {
  /** Stable within the run, for example `activity-5` (scheduled event ID). */
  id: string;
  kind: WorkflowNodeKind;
  /**
   * Activity type, signal or update name, child workflow type, marker name,
   * or a label the plugin makes (`Timer 5s`, `Start`, `End`, `Waiting`).
   */
  name: string;
  /**
   * One-line summary the workflow gave the step (Temporal user metadata,
   * for example the `summary` activity option). Shown as the step's title,
   * with `name` below it.
   */
  summary?: string;
  status: WorkflowNodeStatus;
  /** Internal steps (workflow tasks, other events) are hidden by default. */
  internal?: boolean;
  /** What a running or waiting step waits for, in words. */
  waitingFor?: string;
  /** `waitingFor` as a code and parameters, to translate it by. */
  waitingForMessage?: WorkflowTextMessage;
  /**
   * When an open timer fires. With `kind` `timeout`, the timer is the time
   * limit of a wait (for example `condition(fn, '24h')`) and `waitingFor`
   * says what the run waits for.
   */
  deadline?: WorkflowDeadline;
  startTime?: string;
  endTime?: string;
  /** Activity ID, timer ID, update ID or child workflow ID. */
  stepId?: string;
  /** Last or current attempt of an activity. */
  attempt?: number;
  maximumAttempts?: number;
  attempts?: WorkflowNodeAttempt[];
  /**
   * Input of the step. One {@link DecodedPayload}, an array of them when
   * there are several payloads, or `null` when the payload list is empty.
   * A marker's details are a map of those values, keyed by detail name.
   * Not the unwrapped JSON.
   */
  input?:
    | DecodedPayload
    | DecodedPayload[]
    | { [name: string]: DecodedPayload | DecodedPayload[] | null }
    | null;
  /**
   * Result of the step: one {@link DecodedPayload}, an array of them, or
   * `null` when the payload list is empty. Not the unwrapped JSON.
   */
  result?: DecodedPayload | DecodedPayload[] | null;
  failure?: WorkflowFailure;
  /**
   * The child workflow, the target of a sent signal, or the next run of a
   * continued-as-new workflow.
   */
  workflow?: { namespace: string; workflowId: string; runId?: string };
  /** Other details, for example the timer duration or a signal's sender. */
  details?: JsonObject;
  /**
   * Structured data attached to this step by backend modules, keyed by
   * module namespace (for example `llm`).
   *
   * @alpha
   */
  extensions?: Record<string, JsonObject>;
  /**
   * Keys of the Temporal event groups of the step, outer groups first, as
   * the history lists them (see `WorkflowGraphResponse.eventGroups`).
   * Experimental, like Event Groups in Temporal.
   *
   * @alpha
   */
  groups?: string[];
  /** The events of the step, oldest first. */
  events: WorkflowNodeEvent[];
}

/**
 * An arrow between two steps: `target` started after `source` ended.
 *
 * @public
 */
export interface WorkflowGraphEdge {
  id: string;
  source: string;
  target: string;
}

/**
 * Steps and arrows of one workflow run, built from its history. The graph,
 * the steps table and the grouped event view use the same response.
 *
 * @public
 */
export interface WorkflowGraphResponse {
  status: WorkflowStatus;
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
  /** Short text of where the run is now: what it waits for or where it failed. */
  current?: string;
  /** The parts of `current`, to translate it by; see {@link WorkflowCurrentMessage}. */
  currentMessages?: WorkflowCurrentMessage[];
  /** How many more open steps there are than `currentMessages` lists. */
  currentMore?: number;
  /** Deadline of the step in `current`, shown in the user's time zone. */
  currentDeadline?: WorkflowDeadline;
  /**
   * Steps that are done (completed activities, timers, children, updates,
   * sent signals).
   */
  completedSteps: number;
  /**
   * Activities, timers, children, updates and sent signals seen so far in the
   * history read.
   * Not a total for a running workflow, because later steps are not known until
   * they run; when `truncated` is true it covers only the first events read.
   */
  totalSteps: number;
  /** True when the history was longer than the backend reads. */
  truncated: boolean;
  /** The run's place among the runs of a workflow that continues as new. */
  runChain?: WorkflowRunChain;
  /**
   * Temporal event groups of the run, in the order they started; left out
   * when the history has none. Experimental, like Event Groups in Temporal.
   *
   * @alpha
   */
  eventGroups?: WorkflowEventGroup[];
  /**
   * True when the run has more event groups than the backend reads, or a
   * step more groups than it reads for one step; the others are left out.
   *
   * @alpha
   */
  eventGroupsTruncated?: boolean;
}

/**
 * Progress of one run, for workflow lists.
 *
 * @public
 */
export interface WorkflowProgressResponse {
  /** Current execution status of the run. */
  status: WorkflowStatus;
  /**
   * Steps that are done (completed activities, timers, children, updates,
   * sent signals) in the events read.
   */
  completedSteps: number;
  /**
   * Steps seen so far in the history read. Not a total for a running
   * workflow, because later steps are not known until they run; when
   * `truncated` is true it covers only the first events read.
   */
  totalSteps: number;
  /** Short text of where the run is now: what it waits for or where it failed. */
  current?: string;
  /** The parts of `current`, to translate it by; see {@link WorkflowCurrentMessage}. */
  currentMessages?: WorkflowCurrentMessage[];
  /** How many more open steps there are than `currentMessages` lists. */
  currentMore?: number;
  /** Deadline of the step in `current`, shown in the user's time zone. */
  currentDeadline?: WorkflowDeadline;
  /** True when the history was longer than the backend reads for progress. */
  truncated: boolean;
}
