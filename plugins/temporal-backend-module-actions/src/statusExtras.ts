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

import type { WorkflowDetail } from '@kwkevinchan/backstage-plugin-temporal-common';

/** Bool search attribute that is true while a workflow waits for approval. */
const APPROVAL_PENDING_ATTRIBUTE = 'ApprovalPending';
const REAUTH_PENDING_ATTRIBUTE = 'ReauthPending';
/** KeywordList (or Keyword) search attribute that names who has to approve. */
const APPROVAL_GROUPS_ATTRIBUTE = 'ApprovalGroups';

/** The longest `awaited` label. */
export const MAX_AWAITED_LENGTH = 200;
/** The longest `summary`. */
export const MAX_SUMMARY_LENGTH = 2000;
/** The most `artifacts` that get-workflow returns. */
export const MAX_ARTIFACTS = 20;
const MAX_ARTIFACT_NAME_LENGTH = 200;
const MAX_ARTIFACT_DESCRIPTION_LENGTH = 500;
const MAX_ARTIFACT_URL_LENGTH = 2000;
const MAX_ARTIFACT_MIME_TYPE_LENGTH = 100;

/** One artifact of a result: a name and optional description, link and media type. */
export interface WorkflowArtifact {
  name: string;
  description?: string;
  url?: string;
  mimeType?: string;
}

/** The bounded part of a workflow result that get-workflow returns. */
export interface ResultSummary {
  summary?: string;
  artifacts?: WorkflowArtifact[];
}

// Control characters other than tab and line feed.
// eslint-disable-next-line no-control-regex
const CONTROL_EXCEPT_LAYOUT = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
// eslint-disable-next-line no-control-regex
const ALL_CONTROL = /[\u0000-\u001F\u007F-\u009F]/g;
// eslint-disable-next-line no-control-regex
const HAS_CONTROL = /[\u0000-\u001F\u007F-\u009F]/;

/**
 * Lines that start a stack trace: a JavaScript or Java frame (`at x (file:1:2)`),
 * a Python traceback or frame, or a Go goroutine dump.
 */
const STACK_START: RegExp[] = [
  /^\s*at\s+\S.*(\(.*\)|:\d+(:\d+)?)\s*$/,
  /^\s*Traceback \(most recent call last\):/,
  /^\s*File ".*", line \d+/,
  /^\s*goroutine \d+ \[/,
];

function isStackStart(line: string): boolean {
  return STACK_START.some(pattern => pattern.test(line));
}

/**
 * Plain text with a length limit: control characters removed, and everything
 * from the first line of a stack trace cut off. Undefined when no text is left.
 */
export function boundedText(
  value: unknown,
  max: number,
  options: { singleLine?: boolean } = {},
): string | undefined {
  if (typeof value !== 'string') return undefined;
  let text = value.replace(CONTROL_EXCEPT_LAYOUT, '');
  const lines = text.split(/\r?\n/);
  const stack = lines.findIndex(isStackStart);
  if (stack >= 0) text = lines.slice(0, stack).join('\n');
  text = options.singleLine
    ? text.replace(ALL_CONTROL, ' ').replace(/\s+/g, ' ')
    : text.replace(/\r/g, '');
  text = text.trim().slice(0, max).trim();
  return text.length > 0 ? text : undefined;
}

/** A Bool search attribute is `true`, or a list with the single value `true`. */
function isTrue(value: unknown): boolean {
  return (
    value === true ||
    (Array.isArray(value) && value.length === 1 && value[0] === true)
  );
}

/**
 * Who a run waits for, as one short label, or undefined when the run does not
 * say. The groups attribute comes first, then the approvers of the run.
 */
function awaitedLabel(
  detail: Pick<WorkflowDetail, 'searchAttributes' | 'approvers'>,
): string | undefined {
  const groups = detail.searchAttributes?.[APPROVAL_GROUPS_ATTRIBUTE];
  const names = (Array.isArray(groups) ? groups : [groups]).filter(
    (g): g is string => typeof g === 'string',
  );
  const label = boundedText(names.join(', '), MAX_AWAITED_LENGTH, {
    singleLine: true,
  });
  if (label) return label;
  return boundedText((detail.approvers ?? []).join(', '), MAX_AWAITED_LENGTH, {
    singleLine: true,
  });
}

/**
 * The approval signal of a run: only a run that is Running and whose
 * `ApprovalPending` search attribute is true waits for approval. Nothing for
 * any other run, so the signal never outlives the wait.
 */
export function approvalSignalOf(
  detail: Pick<WorkflowDetail, 'status' | 'searchAttributes' | 'approvers'>,
): { inputRequired: true; awaited?: string } | undefined {
  if (detail.status !== 'Running') return undefined;
  if (!isTrue(detail.searchAttributes?.[APPROVAL_PENDING_ATTRIBUTE])) {
    return undefined;
  }
  const awaited = awaitedLabel(detail);
  return { inputRequired: true, ...(awaited ? { awaited } : {}) };
}

/**
 * Whether a run waits for its initiator to sign in again: only a run that is
 * Running and whose `ReauthPending` search attribute is true. Nothing for any
 * other run, so the signal never outlives the wait.
 */
export function reauthSignalOf(
  detail: Pick<WorkflowDetail, 'status' | 'searchAttributes'>,
): { reauthRequired: true } | undefined {
  if (detail.status !== 'Running') return undefined;
  if (!isTrue(detail.searchAttributes?.[REAUTH_PENDING_ATTRIBUTE])) {
    return undefined;
  }
  return { reauthRequired: true };
}

/** An absolute `http:` or `https:` link without credentials, or undefined. */
function safeUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  if (text.length === 0 || text.length > MAX_ARTIFACT_URL_LENGTH) {
    return undefined;
  }
  if (HAS_CONTROL.test(text)) return undefined;
  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    if (url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function artifactsOf(value: unknown): WorkflowArtifact[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const artifacts: WorkflowArtifact[] = [];
  for (const item of value) {
    if (artifacts.length >= MAX_ARTIFACTS) break;
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      continue;
    }
    const record = item as Record<string, unknown>;
    const name = boundedText(record.name, MAX_ARTIFACT_NAME_LENGTH, {
      singleLine: true,
    });
    if (!name) continue;
    const description = boundedText(
      record.description,
      MAX_ARTIFACT_DESCRIPTION_LENGTH,
    );
    const url = safeUrl(record.url);
    const mimeType = boundedText(
      record.mimeType,
      MAX_ARTIFACT_MIME_TYPE_LENGTH,
      {
        singleLine: true,
      },
    );
    artifacts.push({
      name,
      ...(description ? { description } : {}),
      ...(url ? { url } : {}),
      ...(mimeType ? { mimeType } : {}),
    });
  }
  return artifacts.length > 0 ? artifacts : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The decoded JSON value of a result payload (the first one when there are
 * several), or undefined for a payload that is not plain JSON.
 */
function resultValue(result: unknown): unknown {
  const payload = Array.isArray(result) ? result[0] : result;
  if (!isRecord(payload) || payload.undecodable === true) return undefined;
  return payload.value;
}

/**
 * Takes the agreed shape out of a workflow result and nothing else: a text
 * `summary` and a list of `artifacts`, each at the top of the result or in its
 * `report` object. A result of another shape gives an empty answer.
 */
export function summarizeResult(result: unknown): ResultSummary {
  const value = resultValue(result);
  if (!isRecord(value)) return {};
  const report = isRecord(value.report) ? value.report : undefined;
  const summary =
    boundedText(value.summary, MAX_SUMMARY_LENGTH) ??
    boundedText(report?.summary, MAX_SUMMARY_LENGTH);
  const artifacts =
    artifactsOf(value.artifacts) ?? artifactsOf(report?.artifacts);
  return {
    ...(summary ? { summary } : {}),
    ...(artifacts ? { artifacts } : {}),
  };
}
