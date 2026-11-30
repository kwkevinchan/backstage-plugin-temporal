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

import { NotFoundError } from '@backstage/errors';
import type {
  ExternalPayload,
  WorkflowDetail,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  readNodeLlmExtension,
  type WorkflowLlmCallResponse,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import type { TemporalHistoryStepsService } from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import { FAILURE_DETAIL_LEVELS, readLlmSteps } from './llm/llm';

/**
 * The payload in External Storage that holds a result or failure, if any,
 * and why a model call would have no record from it.
 */
function readState(
  roots: unknown[],
  decodePayloads: (payloads: unknown) => unknown,
): {
  external?: ExternalPayload;
  reason: string;
} {
  const candidates: unknown[] = [];
  for (const root of roots as any[]) {
    if (root?.payloads) {
      const decoded = decodePayloads(root);
      candidates.push(...(Array.isArray(decoded) ? decoded : [decoded]));
    }
    for (
      let f = root, depth = 0;
      f && depth < FAILURE_DETAIL_LEVELS;
      f = f.cause, depth++
    ) {
      const details = decodePayloads(f.applicationFailureInfo?.details);
      if (Array.isArray(details)) candidates.push(...details);
      else if (details !== undefined) candidates.push(details);
    }
  }
  const external = candidates
    .map(c => (c as any)?.external as ExternalPayload | undefined)
    .find(e => e !== undefined);
  if (external) {
    return {
      external,
      reason:
        'The record is stored in External Storage; the backend shows where it is and does not read it.',
    };
  }
  if (candidates.some(c => (c as any)?.undecodable)) {
    return {
      external,
      reason:
        'The result is encoded by a payload codec (for example encryption); the backend cannot read it.',
    };
  }
  return { external, reason: 'The result has no record of the model call.' };
}

/**
 * True when `scheduledEventId` is a positive integer after the last event read
 * from history (or when no numeric event IDs were present at all).
 */
function isAfterReadEvents(
  events: unknown[],
  scheduledEventId: string,
): boolean {
  if (!/^\d+$/.test(scheduledEventId)) return false;
  let maxEventId: bigint | undefined;
  for (const event of events as { eventId?: unknown }[]) {
    const raw = event?.eventId;
    if (
      typeof raw !== 'string' &&
      typeof raw !== 'number' &&
      typeof raw !== 'bigint'
    ) {
      continue;
    }
    const text = String(raw);
    if (!/^\d+$/.test(text)) continue;
    const id = BigInt(text);
    if (maxEventId === undefined || id > maxEventId) {
      maxEventId = id;
    }
  }
  return maxEventId === undefined || BigInt(scheduledEventId) > maxEventId;
}

/**
 * Reads the full record of one model call of a workflow run. Callers check
 * permissions first via `temporalAccessServiceRef`.
 */
export class LlmWorkflowQueries {
  constructor(private readonly historySteps: TemporalHistoryStepsService) {}

  async llmCall(
    workflow: WorkflowDetail,
    scheduledEventId: string,
  ): Promise<WorkflowLlmCallResponse> {
    const { steps, nodes, events, truncated, maxEvents, decodePayloads } =
      await this.historySteps.readWorkflowSteps(workflow);
    const llm = readLlmSteps(steps, decodePayloads);
    const nodeId = `activity-${scheduledEventId}`;
    const node = nodes.find(n => n.id === nodeId);
    const summary = node ? readNodeLlmExtension(node)?.call : undefined;
    const read = llm.calls.get(nodeId);
    if (!node || !summary || !read) {
      if (truncated && !node && isAfterReadEvents(events, scheduledEventId)) {
        throw new NotFoundError(
          `Model call ${scheduledEventId} was not found within the first ${maxEvents} history events of this run; the history was truncated`,
        );
      }
      throw new NotFoundError(`No model call ${scheduledEventId} in this run`);
    }
    const { call } = read;
    const entry = steps.find(e => e.node.id === nodeId);
    const result = entry?.result;
    const failures = entry?.failures ?? [];
    const response: WorkflowLlmCallResponse = {
      nodeId,
      activityId: node.stepId ?? '',
      activityType: node.name,
      framework: read.framework,
      status: node.status,
    };
    if (call.record) {
      response.record = call.record;
      if (call.raw !== undefined) response.raw = call.raw;
      return response;
    }
    if (!result && failures.length === 0) {
      response.unavailable =
        summary.record === 'pending'
          ? 'The model call has not ended yet.'
          : 'The model call has no result.';
      return response;
    }
    const { external, reason } = readState(
      result ? [result] : failures,
      decodePayloads,
    );
    if (external) response.external = external;
    response.unavailable = reason;
    return response;
  }
}
