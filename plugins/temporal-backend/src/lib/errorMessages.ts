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

import { ServiceUnavailableError } from '@backstage/errors';

/**
 * The messages of the errors that a failed call to Temporal becomes. They are
 * fixed text: what Temporal or the SDK say (addresses, visibility queries,
 * internal details) is written to the log by `callTemporal`, never sent to
 * the browser.
 */
export const TEMPORAL_ERROR_MESSAGES = {
  notFound: 'Not found in Temporal',
  invalid: 'Temporal rejected the request as invalid',
  alreadyExists: 'The resource already exists in Temporal',
  wrongState: 'The resource is not in a state that allows this',
  notReachable: 'Temporal is not reachable',
  deadline: 'Temporal did not answer in time',
  rateLimited: 'Temporal is rate limiting the backend',
  credentials: 'Temporal refused the credentials of the backend',
  noWorker: 'No worker answered in time',
  queryFailed: 'The workflow failed the query',
  queryRejected: 'The workflow rejected the query',
  updateTimeout: 'The update did not finish in time',
  /**
   * Pause or unpause is not available: the server is older than 1.30, or
   * `frontend.WorkflowPauseEnabled` is off. The text does not repeat what
   * Temporal said (that message can name the namespace).
   */
  pauseNotSupported:
    'Temporal Server does not support workflow pause, or frontend.WorkflowPauseEnabled is off. Workflow pause needs Temporal Server 1.30 or newer with that dynamic config enabled.',
} as const;

/** The code of each message, which a frontend finds its translation by. */
export const TEMPORAL_ERROR_CODES: Record<
  keyof typeof TEMPORAL_ERROR_MESSAGES,
  string
> = {
  notFound: 'not_found',
  invalid: 'request_invalid',
  alreadyExists: 'already_exists',
  wrongState: 'wrong_state',
  notReachable: 'not_reachable',
  deadline: 'deadline_exceeded',
  rateLimited: 'rate_limited',
  credentials: 'credentials_refused',
  noWorker: 'no_worker',
  queryFailed: 'query_failed',
  queryRejected: 'query_rejected',
  updateTimeout: 'update_timeout',
  pauseNotSupported: 'pause_not_supported',
};

/**
 * Adds a code and parameters to an error. The Backstage backend sends them in
 * the body next to the message.
 */
export function withCode<E extends Error>(
  error: E,
  code: string,
  params?: Record<string, string>,
): E {
  return Object.assign(error, params ? { code, params } : { code });
}

/** An error with one of {@link TEMPORAL_ERROR_MESSAGES} and its code. */
export function temporalError<E extends Error>(
  ErrorClass: new (message: string) => E,
  key: keyof typeof TEMPORAL_ERROR_MESSAGES,
): E {
  return withCode(
    new ErrorClass(TEMPORAL_ERROR_MESSAGES[key]),
    TEMPORAL_ERROR_CODES[key],
  );
}

/**
 * True for the error that `mapTemporalError` makes of a call that
 * Temporal refused for its rate limit (`RESOURCE_EXHAUSTED`).
 */
export function isRateLimitedError(error: unknown): boolean {
  return (
    error instanceof ServiceUnavailableError &&
    error.message === TEMPORAL_ERROR_MESSAGES.rateLimited
  );
}

/**
 * True for the error that `mapTemporalError` makes of a call that
 * Temporal did not answer within its deadline.
 */
export function isDeadlineError(error: unknown): boolean {
  return (
    error instanceof ServiceUnavailableError &&
    error.message === TEMPORAL_ERROR_MESSAGES.deadline
  );
}
