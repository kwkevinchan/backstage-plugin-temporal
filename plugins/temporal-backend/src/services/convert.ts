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

import type { JsonObject, JsonValue } from '@backstage/types';
import type { TemporalService } from '@kwkevinchan/backstage-plugin-temporal-node';
import {
  DecodedPayload,
  PendingActivity,
  RawTemporalPayload,
  WorkflowEventPayloadsResponse,
  WorkflowResultResponse,
  WorkflowDetail,
  WorkflowFailure,
  WorkflowHistoryEvent,
  WorkflowStatus,
  WorkflowSummary,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { describeUndecodable, rawPayloadOf } from '../lib/payloads';
import {
  referenceInfo,
  referenceOf,
  REFERENCE_ENCODING,
} from '../lib/storageReference';

/*
 * Conversion from Temporal API messages to the plugin's JSON types. The input
 * is the protobuf JSON form (`message.toJSON()`): 64-bit numbers and bytes are
 * strings, enums are names, timestamps are `{ seconds, nanos }`.
 */

type Json = any;

const STATUS_NAMES: Record<string, WorkflowStatus> = {
  WORKFLOW_EXECUTION_STATUS_RUNNING: 'Running',
  WORKFLOW_EXECUTION_STATUS_PAUSED: 'Paused',
  WORKFLOW_EXECUTION_STATUS_COMPLETED: 'Completed',
  WORKFLOW_EXECUTION_STATUS_FAILED: 'Failed',
  WORKFLOW_EXECUTION_STATUS_CANCELED: 'Canceled',
  WORKFLOW_EXECUTION_STATUS_TERMINATED: 'Terminated',
  WORKFLOW_EXECUTION_STATUS_CONTINUED_AS_NEW: 'ContinuedAsNew',
  WORKFLOW_EXECUTION_STATUS_TIMED_OUT: 'TimedOut',
};

export function toStatus(value: unknown): WorkflowStatus {
  return (typeof value === 'string' && STATUS_NAMES[value]) || 'Unknown';
}

function isTimestampLike(value: Json): boolean {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length > 0 &&
    Object.keys(value).every(k => k === 'seconds' || k === 'nanos')
  );
}

/** Largest absolute millisecond value `Date#toISOString` can format. */
const MAX_DATE_MS = 8.64e15;

/** ISO time of an epoch millisecond, or undefined when `Date` cannot format it. */
export function isoFromEpochMs(ms: number): string | undefined {
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_DATE_MS) return undefined;
  try {
    return new Date(ms).toISOString();
  } catch {
    return undefined;
  }
}

export function toIsoTime(value: Json): string | undefined {
  if (!isTimestampLike(value)) return undefined;
  const ms =
    Number(value.seconds ?? 0) * 1000 +
    Math.floor(Number(value.nanos ?? 0) / 1e6);
  if (!Number.isFinite(ms) || ms <= 0) return undefined;
  return isoFromEpochMs(ms);
}

/** Milliseconds of a `Duration` message (JSON form). */
export function durationToMs(value: Json): number | undefined {
  if (!isTimestampLike(value)) return undefined;
  const ms = Number(value.seconds ?? 0) * 1000 + Number(value.nanos ?? 0) / 1e6;
  return Number.isFinite(ms) ? ms : undefined;
}

function toDuration(value: Json): string {
  const seconds = Number(value.seconds ?? 0) + Number(value.nanos ?? 0) / 1e9;
  return `${Number(seconds.toFixed(3))}s`;
}

function decodeBase64(value: unknown): string {
  return typeof value === 'string'
    ? Buffer.from(value, 'base64').toString('utf8')
    : '';
}

function isPayload(value: Json): boolean {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof value.metadata === 'object' &&
    value.metadata !== null &&
    'encoding' in value.metadata &&
    // `externalPayloads`: the size of a payload in External Storage.
    Object.keys(value).every(
      k => k === 'metadata' || k === 'data' || k === 'externalPayloads',
    )
  );
}

/**
 * Decodes a payload like the default data converter. JSON payloads become
 * `{ encoding, value }`. Anything else (binary, protobuf, encrypted by a
 * codec, broken JSON) becomes `{ encoding, size, undecodable: true }`, since
 * the backend has no codec; the data itself is not sent. References of
 * payloads in External Storage become `{ encoding, external }`: the
 * backend shows where the payload is and never reads it.
 */
export function decodePayload(payload: Json): JsonObject {
  const reference = referenceOf(payload);
  if (reference) {
    return {
      encoding: REFERENCE_ENCODING,
      external: referenceInfo(reference) as unknown as JsonObject,
    };
  }
  return decodePlainPayload(payload);
}

function decodePlainPayload(payload: Json): JsonObject {
  const metadata: Record<string, string> = {};
  for (const [key, raw] of Object.entries(payload.metadata ?? {})) {
    metadata[key] = decodeBase64(raw);
  }
  const encoding = String(metadata.encoding ?? '');
  if (encoding === 'binary/null') {
    return { encoding, value: null };
  }
  if (encoding === 'json/plain' || encoding === 'json/protobuf') {
    try {
      return {
        encoding,
        value: JSON.parse(decodeBase64(payload.data ?? '')) as JsonValue,
      };
    } catch {
      // fall through to the raw form
    }
  }
  const size =
    typeof payload.data === 'string'
      ? Buffer.from(payload.data, 'base64').length
      : 0;
  return describeUndecodable(encoding, size, metadata);
}

/** Orders the entries of a map by key, in code unit order. */
function byKey([a]: [string, unknown], [b]: [string, unknown]): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

/**
 * The maps of payloads in Temporal messages: search attributes
 * (`indexedFields`), memo and header (`fields`). Temporal sends them in no
 * fixed order; the responses give them by key.
 */
const PAYLOAD_MAP_KEYS = new Set(['indexedFields', 'fields']);

/**
 * Converts protobuf JSON into display JSON: payloads, times, durations.
 * The maps of payloads are ordered by key.
 */
export function toDisplayJson(value: Json, key = ''): JsonValue {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map(v => toDisplayJson(v, key));
  if (typeof value !== 'object') return value as JsonValue;
  if (isPayload(value)) return decodePayload(value);
  if (isTimestampLike(value)) {
    return /time(stamp)?$/i.test(key)
      ? toIsoTime(value) ?? null
      : toDuration(value);
  }
  const entries = Object.entries(value);
  if (PAYLOAD_MAP_KEYS.has(key)) entries.sort(byKey);
  const out: JsonObject = {};
  for (const [k, v] of entries) {
    out[k] = toDisplayJson(v, k);
  }
  return out;
}

/** The plain values of a map of payloads (search attributes, memo), by key. */
function decodePayloadMap(fields: Json): JsonObject {
  const out: JsonObject = {};
  const entries = Object.entries(fields ?? {}).sort(byKey);
  for (const [name, payload] of entries) {
    const decoded = decodePayload(payload);
    out[name] = 'value' in decoded ? decoded.value : decoded;
  }
  return out;
}

/** Decodes the indexed fields of search attributes into plain values. */
export function decodeSearchAttributes(raw: Json): JsonObject {
  return decodePayloadMap(raw?.indexedFields);
}

/**
 * The search attributes of a detail: the entity and initiator attributes
 * first (when present), then the others by key.
 */
function withOwnAttributesFirst(
  attributes: JsonObject,
  options: ConvertOptions,
): JsonObject {
  const first = [
    options.entityRefAttribute,
    options.initiatorAttribute,
    options.approversAttribute,
  ];
  const out: JsonObject = {};
  for (const name of first) {
    if (name && name in attributes) out[name] = attributes[name];
  }
  return { ...out, ...attributes };
}

function firstString(value: JsonValue | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}

function stringList(value: JsonValue | undefined): string[] | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : undefined;
  }
  if (Array.isArray(value)) {
    const list = value
      .filter((v): v is string => typeof v === 'string')
      .map(v => v.trim())
      .filter(Boolean);
    return list.length > 0 ? list : undefined;
  }
  return undefined;
}

export interface ConvertOptions {
  namespace: string;
  entityRefAttribute?: string;
  initiatorAttribute?: string;
  approversAttribute?: string;
  webUiUrl?: (ref: {
    namespace: string;
    workflowId: string;
    runId: string;
  }) => string | undefined;
}

/** The conversion options of a namespace, from the settings of the plugin. */
export function convertOptionsOf(
  temporal: Pick<TemporalService, 'getSearchAttributeNames' | 'getWebUiUrl'>,
  namespace: string,
): ConvertOptions {
  const attributes = temporal.getSearchAttributeNames();
  return {
    namespace,
    entityRefAttribute: attributes.entityRef,
    initiatorAttribute: attributes.initiator,
    approversAttribute: attributes.approvers,
    webUiUrl: ref => temporal.getWebUiUrl(ref),
  };
}

/** Converts a `WorkflowExecutionInfo` message (JSON form). */
export function toWorkflowSummary(
  info: Json,
  options: ConvertOptions,
): WorkflowSummary {
  const workflowId: string = info.execution?.workflowId ?? '';
  const runId: string = info.execution?.runId ?? '';
  const searchAttributes = decodeSearchAttributes(info.searchAttributes);
  const summary: WorkflowSummary = {
    namespace: options.namespace,
    workflowId,
    runId,
    workflowType: info.type?.name ?? '',
    taskQueue: info.taskQueue || undefined,
    status: toStatus(info.status),
    startTime: toIsoTime(info.startTime),
    closeTime: toIsoTime(info.closeTime),
    historyLength:
      info.historyLength !== undefined ? Number(info.historyLength) : undefined,
  };
  if (options.entityRefAttribute) {
    summary.entityRef = firstString(
      searchAttributes[options.entityRefAttribute],
    );
  }
  if (options.initiatorAttribute) {
    summary.initiator = firstString(
      searchAttributes[options.initiatorAttribute],
    );
  }
  if (options.approversAttribute) {
    summary.approvers = stringList(
      searchAttributes[options.approversAttribute],
    );
  }
  const webUiUrl = options.webUiUrl?.({
    namespace: options.namespace,
    workflowId,
    runId,
  });
  if (webUiUrl) summary.webUiUrl = webUiUrl;
  return dropUndefined(summary);
}

const FAILURE_KINDS: Record<string, string> = {
  applicationFailureInfo: 'ApplicationFailure',
  timeoutFailureInfo: 'TimeoutFailure',
  canceledFailureInfo: 'CanceledFailure',
  terminatedFailureInfo: 'TerminatedFailure',
  serverFailureInfo: 'ServerFailure',
  resetWorkflowFailureInfo: 'ResetWorkflowFailure',
  activityFailureInfo: 'ActivityFailure',
  childWorkflowExecutionFailureInfo: 'ChildWorkflowFailure',
  nexusOperationExecutionFailureInfo: 'NexusOperationFailure',
};

/**
 * Causes read below a failure: a failure is shown with at most this many
 * causes, and the graph looks this deep for the step a run failed at.
 */
export const MAX_CAUSE_DEPTH = 20;

/** Converts a `Failure` message (JSON form), keeping the cause chain. */
export function toWorkflowFailure(
  failure: Json,
  depth = 0,
): WorkflowFailure | undefined {
  if (!failure || typeof failure !== 'object') return undefined;
  const kindKey = Object.keys(FAILURE_KINDS).find(k => k in failure);
  const info = kindKey ? failure[kindKey] : undefined;
  let message: string = failure.message ?? '';
  if (!message && kindKey === 'activityFailureInfo') {
    message = `Activity ${info?.activityType?.name ?? ''} failed`.trim();
  }
  if (!message && kindKey === 'timeoutFailureInfo') {
    message = `Timeout (${info?.timeoutType ?? 'unknown'})`;
  }
  const out: WorkflowFailure = {
    message,
    kind: kindKey ? FAILURE_KINDS[kindKey] : undefined,
    type:
      kindKey === 'applicationFailureInfo'
        ? info?.type || undefined
        : undefined,
    source: failure.source || undefined,
    stackTrace: failure.stackTrace || undefined,
    nonRetryable:
      kindKey === 'applicationFailureInfo'
        ? Boolean(info?.nonRetryable)
        : undefined,
    cause:
      depth < MAX_CAUSE_DEPTH
        ? toWorkflowFailure(failure.cause, depth + 1)
        : undefined,
  };
  return dropUndefined(out);
}

/** Failure of a closed execution, from its closing history event. */
export function failureFromCloseEvent(
  event: Json,
): WorkflowFailure | undefined {
  if (!event) return undefined;
  if (event.workflowExecutionFailedEventAttributes) {
    return toWorkflowFailure(
      event.workflowExecutionFailedEventAttributes.failure,
    );
  }
  if (event.workflowExecutionTimedOutEventAttributes) {
    return { message: 'Workflow execution timed out', kind: 'TimeoutFailure' };
  }
  if (event.workflowExecutionTerminatedEventAttributes) {
    const reason = event.workflowExecutionTerminatedEventAttributes.reason;
    return {
      message: reason ? `Terminated: ${reason}` : 'Terminated',
      kind: 'TerminatedFailure',
    };
  }
  return undefined;
}

/**
 * Result or failure of a run, from its close event. A missing event (a
 * running run) or a close without a result or failure yields an empty
 * object.
 */
export function resultFromCloseEvent(
  event: Json | undefined,
): Pick<WorkflowResultResponse, 'result' | 'failure'> {
  if (!event) return {};
  const completed = event.workflowExecutionCompletedEventAttributes;
  if (completed) {
    return { result: decodePayloads(completed.result) ?? null };
  }
  const failure = failureFromCloseEvent(event);
  return failure ? { failure } : {};
}

const PENDING_STATES: Record<string, string> = {
  PENDING_ACTIVITY_STATE_SCHEDULED: 'Scheduled',
  PENDING_ACTIVITY_STATE_STARTED: 'Started',
  PENDING_ACTIVITY_STATE_CANCEL_REQUESTED: 'CancelRequested',
  PENDING_ACTIVITY_STATE_PAUSED: 'Paused',
  PENDING_ACTIVITY_STATE_PAUSE_REQUESTED: 'PauseRequested',
};

export function toPendingActivity(raw: Json): PendingActivity {
  return dropUndefined({
    activityId: raw.activityId ?? '',
    activityType: raw.activityType?.name ?? '',
    state: PENDING_STATES[raw.state] ?? String(raw.state ?? 'Unknown'),
    attempt: raw.attempt !== undefined ? Number(raw.attempt) : undefined,
    maximumAttempts:
      raw.maximumAttempts !== undefined
        ? Number(raw.maximumAttempts)
        : undefined,
    scheduledTime: toIsoTime(raw.scheduledTime),
    lastStartedTime: toIsoTime(raw.lastStartedTime),
    lastHeartbeatTime: toIsoTime(raw.lastHeartbeatTime),
    lastFailure: toWorkflowFailure(raw.lastFailure),
  });
}

/** Converts a `DescribeWorkflowExecutionResponse` message (JSON form). */
export function toWorkflowDetail(
  describe: Json,
  options: ConvertOptions & { closeEvent?: Json },
): WorkflowDetail {
  const info = describe.workflowExecutionInfo ?? {};
  const summary = toWorkflowSummary(info, options);
  const memo = decodePayloadMap(info.memo?.fields);
  const parent = info.parentExecution?.workflowId
    ? dropUndefined({
        workflowId: info.parentExecution.workflowId as string,
        runId: (info.parentExecution.runId as string) || undefined,
      })
    : undefined;
  return dropUndefined({
    ...summary,
    parent,
    searchAttributes: withOwnAttributesFirst(
      decodeSearchAttributes(info.searchAttributes),
      options,
    ),
    memo: Object.keys(memo).length > 0 ? memo : undefined,
    failure: failureFromCloseEvent(options.closeEvent),
    continuedAsNewRunId:
      (options.closeEvent?.workflowExecutionContinuedAsNewEventAttributes
        ?.newExecutionRunId as string) || undefined,
    firstRunId: (info.firstRunId as string) || undefined,
    pendingActivities: (describe.pendingActivities ?? []).map(
      toPendingActivity,
    ),
  });
}

const EVENT_ATTRIBUTES_SUFFIX = 'EventAttributes';

/** `EVENT_TYPE_ACTIVITY_TASK_SCHEDULED` becomes `ActivityTaskScheduled`. */
export function eventTypeName(value: unknown): string {
  return String(value ?? 'Unspecified')
    .replace(/^EVENT_TYPE_/, '')
    .toLowerCase()
    .replace(/(^|_)([a-z])/g, (_m, _s, c: string) => c.toUpperCase());
}

/** Converts a `HistoryEvent` message (JSON form). */
export function toHistoryEvent(event: Json): WorkflowHistoryEvent {
  const attributesKey = Object.keys(event).find(k =>
    k.endsWith(EVENT_ATTRIBUTES_SUFFIX),
  );
  return dropUndefined({
    eventId: String(event.eventId ?? ''),
    eventTime: toIsoTime(event.eventTime),
    eventType: eventTypeName(event.eventType),
    attributes: attributesKey
      ? (toDisplayJson(event[attributesKey]) as JsonObject)
      : undefined,
  });
}

export function dropUndefined<T extends object>(value: T): T {
  for (const key of Object.keys(value) as (keyof T)[]) {
    if (value[key] === undefined) delete value[key];
  }
  return value;
}

/** Page tokens are opaque base64 strings for the frontend. */
export function encodePageToken(token: unknown): string | undefined {
  if (!token) return undefined;
  if (typeof token === 'string') return token || undefined;
  if (token instanceof Uint8Array) {
    return token.length > 0 ? Buffer.from(token).toString('base64') : undefined;
  }
  return undefined;
}

export function decodePageToken(token: unknown): Uint8Array | undefined {
  if (token === undefined || token === '') return undefined;
  if (typeof token !== 'string' || !/^[A-Za-z0-9+/=_-]{1,4096}$/.test(token)) {
    throw new TypeError('Invalid page token');
  }
  return Buffer.from(token, 'base64');
}

/**
 * Decodes `{ payloads }`. One payload becomes a {@link DecodedPayload};
 * several become an array of them. An empty list is undefined.
 */
export function decodePayloads(
  raw: Json,
): DecodedPayload | DecodedPayload[] | undefined {
  const payloads: Json[] | undefined = raw?.payloads;
  if (!Array.isArray(payloads) || payloads.length === 0) return undefined;
  const decoded = payloads.map(p =>
    isPayload(p) ? decodePayload(p) : (toDisplayJson(p) as JsonObject),
  );
  return (decoded.length === 1 ? decoded[0] : decoded) as
    | DecodedPayload
    | DecodedPayload[];
}

/**
 * The summary of the step an event starts: Temporal's user metadata, a
 * `json/plain` text set by the workflow (for example the `summary` option
 * of an activity, a timer or a child workflow). First line only.
 */
export function summaryOf(event: Json): string | undefined {
  const payload = event.userMetadata?.summary;
  if (!payload) return undefined;
  const decoded = decodePayload(payload);
  return summaryText('value' in decoded ? decoded.value : undefined);
}

/**
 * The text a step summary or an event group label shows: the first line,
 * trimmed, or undefined for anything else than a non-empty text.
 */
export function summaryText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const line = value.trim().split('\n')[0].trim();
  return line || undefined;
}

/**
 * Extracts raw base64 payloads from one history event's attributes, keyed by
 * field name (such as `input`, `result`, `details`), for browser-side
 * decoding with a Codec Server. The backend never decodes or inspects the
 * payload bytes.
 */
export function extractEventRawPayloads(
  event: Json,
): WorkflowEventPayloadsResponse {
  const payloads: Record<string, RawTemporalPayload[]> = {};
  const attrKey = Object.keys(event ?? {}).find(k =>
    k.endsWith(EVENT_ATTRIBUTES_SUFFIX),
  );
  const attrs = attrKey ? event[attrKey] : undefined;

  const extractList = (container: unknown): RawTemporalPayload[] => {
    if (
      !container ||
      typeof container !== 'object' ||
      Array.isArray(container)
    ) {
      return [];
    }
    const list = (container as Record<string, unknown>).payloads;
    if (!Array.isArray(list)) return [];
    return list.filter(isPayload).map(rawPayloadOf);
  };

  const collect = (prefix: string, container: unknown) => {
    if (
      !container ||
      typeof container !== 'object' ||
      Array.isArray(container)
    ) {
      return;
    }
    const obj = container as Record<string, unknown>;
    const direct = extractList(obj);
    if (direct.length > 0 && prefix) {
      payloads[prefix] = direct;
      return;
    }
    for (const [k, v] of Object.entries(obj)) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      const next = prefix ? `${prefix}.${k}` : k;
      const nested = extractList(v);
      if (nested.length > 0) {
        payloads[next] = nested;
      } else if (!prefix && (k === 'outcome' || k === 'details')) {
        collect(next, v);
      }
    }
  };

  if (attrs && typeof attrs === 'object') {
    collect('', attrs);
    const attrsObj = attrs as Record<string, unknown>;
    for (const reqKey of ['request', 'acceptedRequest', 'rejectedRequest']) {
      const req = attrsObj[reqKey];
      if (!req || typeof req !== 'object' || Array.isArray(req)) continue;
      const reqInput = (req as Record<string, unknown>).input;
      if (
        !reqInput ||
        typeof reqInput !== 'object' ||
        Array.isArray(reqInput)
      ) {
        continue;
      }
      const argsList = extractList((reqInput as Record<string, unknown>).args);
      if (argsList.length > 0 && !payloads.input) {
        payloads.input = argsList;
      }
    }
  }

  return {
    eventId: String(event?.eventId ?? ''),
    eventType: eventTypeName(event?.eventType),
    payloads,
  };
}
