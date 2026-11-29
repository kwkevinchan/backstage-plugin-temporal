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

import {
  ConflictError,
  InputError,
  NotFoundError,
  NotImplementedError,
  ServiceUnavailableError,
} from '@backstage/errors';
import {
  WorkflowNotFoundError,
  WorkflowUpdateFailedError,
  WorkflowUpdateRPCTimeoutOrCancelledError,
} from '@temporalio/client';
import { BACKSTAGE_ERRORS } from '../lib/backstageErrors';
import { TEMPORAL_ERROR_MESSAGES } from '../lib/errorMessages';

/** gRPC status codes used to map Temporal errors to HTTP errors. */
const GRPC_INVALID_ARGUMENT = 3;
const GRPC_ALREADY_EXISTS = 6;
const GRPC_PERMISSION_DENIED = 7;
const GRPC_UNAUTHENTICATED = 16;
const GRPC_DEADLINE_EXCEEDED = 4;
const GRPC_FAILED_PRECONDITION = 9;
const GRPC_NOT_FOUND = 5;
const GRPC_RESOURCE_EXHAUSTED = 8;
const GRPC_UNAVAILABLE = 14;
const GRPC_UNIMPLEMENTED = 12;

/**
 * Text that means workflow pause is off or the server has no pause API.
 * Server 1.32 answers `UNIMPLEMENTED` when `frontend.WorkflowPauseEnabled`
 * is off; some versions use `FAILED_PRECONDITION` for the same flag.
 */
const PAUSE_NOT_ENABLED = /not enabled|disabled|WorkflowPauseEnabled/i;

/**
 * The gRPC status code and message of a Temporal error. The raw service
 * calls throw the gRPC error itself; the client's higher-level APIs (the
 * schedule client) wrap it in a `ServiceError` with the gRPC error as
 * `cause`.
 */
export function grpcErrorOf(error: unknown): {
  code: unknown;
  message: string;
} {
  const message = (error as Error)?.message ?? String(error);
  const own = (error as { code?: unknown })?.code;
  if (own !== undefined) return { code: own, message };
  const cause = (error as { cause?: { code?: unknown; details?: unknown } })
    ?.cause;
  if (cause?.code === undefined) return { code: undefined, message };
  const details = typeof cause.details === 'string' ? cause.details : '';
  return {
    code: cause.code,
    message: details ? `${message}: ${details}` : message,
  };
}

/** Names of the gRPC status codes, as they appear in log fields. */
const GRPC_STATUS_NAMES: Record<number, string> = {
  1: 'CANCELLED',
  2: 'UNKNOWN',
  3: 'INVALID_ARGUMENT',
  4: 'DEADLINE_EXCEEDED',
  5: 'NOT_FOUND',
  6: 'ALREADY_EXISTS',
  7: 'PERMISSION_DENIED',
  8: 'RESOURCE_EXHAUSTED',
  9: 'FAILED_PRECONDITION',
  10: 'ABORTED',
  11: 'OUT_OF_RANGE',
  12: 'UNIMPLEMENTED',
  13: 'INTERNAL',
  14: 'UNAVAILABLE',
  15: 'DATA_LOSS',
  16: 'UNAUTHENTICATED',
};

/** gRPC statuses that the user causes, not the server or its credentials. */
const USER_CAUSED_STATUSES = new Set([
  GRPC_NOT_FOUND,
  GRPC_INVALID_ARGUMENT,
  GRPC_ALREADY_EXISTS,
  GRPC_FAILED_PRECONDITION,
]);

/** Errors of the Temporal client that the user's request causes. */
const USER_CAUSED_ERRORS = new Set([
  'ScheduleNotFoundError',
  'NamespaceNotFoundError',
  'WorkflowNotFoundError',
  'WorkflowUpdateFailedError',
]);

/**
 * What to log about a failed call to Temporal: the gRPC status (read before
 * the error is mapped, because the mapped error keeps neither), the name of
 * the error and the log level. A failure that the server or the backend's
 * credentials cause is a `warn`; one that the user's request causes is a
 * `debug`. A query that no worker answers in time is the user's workflow.
 */
export function describeTemporalFailure(
  error: unknown,
  options: { query?: boolean } = {},
): {
  level: 'warn' | 'debug';
  errorName: string;
  grpcCode?: number;
  grpcStatus?: string;
} {
  const errorName = error instanceof Error ? error.name : 'Error';
  const { code } = grpcErrorOf(error);
  if (typeof code === 'number') {
    const user =
      USER_CAUSED_STATUSES.has(code) ||
      (code === GRPC_DEADLINE_EXCEEDED && options.query === true);
    return {
      level: user ? 'debug' : 'warn',
      errorName,
      grpcCode: code,
      grpcStatus: GRPC_STATUS_NAMES[code] ?? 'UNKNOWN',
    };
  }
  const user =
    USER_CAUSED_ERRORS.has(errorName) || BACKSTAGE_ERRORS.has(errorName);
  return {
    level: user && errorName !== 'ServiceUnavailableError' ? 'debug' : 'warn',
    errorName,
  };
}

/** The schedule client's error for a schedule that does not exist. */
export function isScheduleNotFound(error: unknown): boolean {
  return (error as Error)?.name === 'ScheduleNotFoundError';
}

/** The client's error for a namespace that the server does not have. */
function isNamespaceNotFound(error: unknown): boolean {
  return (error as Error)?.name === 'NamespaceNotFoundError';
}

/**
 * Rethrows a Temporal (gRPC) error as the Backstage error of its HTTP status,
 * with a fixed message. An error without a mapping is rethrown as it is: it
 * becomes a 500 with a fixed message in `unexpectedErrorHandler`.
 */
export function mapTemporalError(error: unknown): never {
  const { code } = grpcErrorOf(error);
  if (
    code === GRPC_NOT_FOUND ||
    isScheduleNotFound(error) ||
    isNamespaceNotFound(error)
  ) {
    throw new NotFoundError(TEMPORAL_ERROR_MESSAGES.notFound);
  }
  if (code === GRPC_INVALID_ARGUMENT) {
    throw new InputError(TEMPORAL_ERROR_MESSAGES.invalid);
  }
  if (code === GRPC_UNAVAILABLE) {
    throw new ServiceUnavailableError(TEMPORAL_ERROR_MESSAGES.notReachable);
  }
  if (code === GRPC_DEADLINE_EXCEEDED) {
    throw new ServiceUnavailableError(TEMPORAL_ERROR_MESSAGES.deadline);
  }
  if (code === GRPC_RESOURCE_EXHAUSTED) {
    // The backend's own connection is rate limited, not the user.
    throw new ServiceUnavailableError(TEMPORAL_ERROR_MESSAGES.rateLimited);
  }
  if (code === GRPC_PERMISSION_DENIED || code === GRPC_UNAUTHENTICATED) {
    // The backend's own credentials, not the user's: a server-side problem.
    throw new ServiceUnavailableError(TEMPORAL_ERROR_MESSAGES.credentials);
  }
  throw error;
}

/**
 * Rethrows an error of opening the connection to Temporal (the first call,
 * or a call after a failed attempt) as a 503, like an unavailable server.
 */
export function mapConnectionError(_error: unknown): never {
  throw new ServiceUnavailableError(TEMPORAL_ERROR_MESSAGES.notReachable);
}

/**
 * FailedPrecondition text that means no worker is polling the task queue.
 * Matching returns the first, about a second before the deadline, when it has
 * not seen a poller within its window (the worker has stopped). A drained
 * worker-deployment version returns the second. Neither text names the task
 * queue. A task queue that has never run a worker is a deadline instead, and
 * any other FailedPrecondition is the workflow's state.
 */
const NO_WORKER_QUERY =
  /no poller seen for task queue recently, worker may be down|has no pollers to answer the query/;

/** The gRPC message and details, so a wrapped error is still recognizable. */
function queryErrorText(error: unknown): string {
  const { message } = grpcErrorOf(error);
  const own = (error as { details?: unknown })?.details;
  const details = typeof own === 'string' ? own : '';
  return details ? `${message}\n${details}` : message;
}

/**
 * Like {@link mapTemporalError}, with the errors of a query.
 *
 * A query handler that fails, or a query name the workflow does not have, is
 * `INVALID_ARGUMENT` (400). `FAILED_PRECONDITION` is 409, except when its text
 * says no worker is polling, which is 503. A workflow that rejects the query
 * in its response (`queryRejected`, including because its state rejects
 * queries) is not an error here. A deadline is 503: the server answers
 * `DEADLINE_EXCEEDED` ("query timed out before a worker could process it")
 * when a worker that was polling recently does not answer, and when the task
 * queue has never run a worker.
 */
export function mapQueryError(error: unknown): never {
  const { code } = grpcErrorOf(error);
  if (code === GRPC_INVALID_ARGUMENT) {
    // The query handler failed, or no handler has this name.
    throw new InputError(TEMPORAL_ERROR_MESSAGES.queryFailed);
  }
  if (code === GRPC_FAILED_PRECONDITION) {
    if (NO_WORKER_QUERY.test(queryErrorText(error))) {
      throw new ServiceUnavailableError(TEMPORAL_ERROR_MESSAGES.noWorker);
    }
    throw new ConflictError(TEMPORAL_ERROR_MESSAGES.queryRejected);
  }
  if (code === GRPC_DEADLINE_EXCEEDED) {
    throw new ServiceUnavailableError(TEMPORAL_ERROR_MESSAGES.noWorker);
  }
  return mapTemporalError(error);
}

/**
 * For pause and unpause. `UNIMPLEMENTED` (server older than 1.30, or
 * `frontend.WorkflowPauseEnabled` off on current servers) and a
 * `FAILED_PRECONDITION` whose text says the feature is not enabled become
 * 501. Any other `FAILED_PRECONDITION` is 409, including the no-worker
 * texts that a query maps to 503: those texts are not a pause failure.
 * This never calls {@link mapQueryError}.
 */
export function mapPauseError(error: unknown): never {
  const { code } = grpcErrorOf(error);
  if (
    code === GRPC_UNIMPLEMENTED ||
    (code === GRPC_FAILED_PRECONDITION &&
      PAUSE_NOT_ENABLED.test(queryErrorText(error)))
  ) {
    throw new NotImplementedError(TEMPORAL_ERROR_MESSAGES.pauseNotSupported);
  }
  if (code === GRPC_FAILED_PRECONDITION) {
    throw new ConflictError(TEMPORAL_ERROR_MESSAGES.wrongState);
  }
  return mapCommandError(error);
}

/**
 * For the operations that change workflows and schedules
 * (`WorkflowCommands`): a workflow ID that is taken and a workflow in the
 * wrong state are conflicts. An operation waits for Temporal, not for a
 * worker, so a missed deadline is Temporal's.
 */
export function mapCommandError(error: unknown): never {
  const { code } = grpcErrorOf(error);
  if (code === GRPC_ALREADY_EXISTS) {
    throw new ConflictError(TEMPORAL_ERROR_MESSAGES.alreadyExists);
  }
  if (code === GRPC_FAILED_PRECONDITION) {
    throw new ConflictError(TEMPORAL_ERROR_MESSAGES.wrongState);
  }
  return mapTemporalError(error);
}

/**
 * Like {@link mapCommandError}, for operations addressed to a workflow chain
 * via `firstExecutionRunId` without a `runId` (terminate, cancel, update):
 * Temporal answers `NOT_FOUND` when the chain has already closed or when the
 * workflow ID now belongs to a different execution chain, both of which are
 * conflicts (`409`) on an opened run.
 */
export function mapChainCommandError(
  workflowId: string,
  error: unknown,
): never {
  const { code, message } = grpcErrorOf(error);
  const details =
    typeof (error as { details?: unknown })?.details === 'string'
      ? (error as { details: string }).details
      : '';
  if (code === GRPC_NOT_FOUND) {
    if (
      /already completed/i.test(message) ||
      /already completed/i.test(details)
    ) {
      throw new ConflictError(`Workflow ${workflowId} has already ended`);
    }
    throw new ConflictError(
      `Workflow ${workflowId} now belongs to a different execution chain`,
    );
  }
  return mapCommandError(error);
}

/**
 * For custom actions: Backstage errors are kept, the errors of the Temporal
 * client become the error of what they mean (a workflow that is not found,
 * an update that failed or did not finish in time), and gRPC errors are
 * mapped like those of the built-in operations. Anything else stays a 500.
 */
export function mapActionError(error: unknown): never {
  if (error instanceof Error && BACKSTAGE_ERRORS.has(error.name)) throw error;
  if (error instanceof WorkflowNotFoundError) {
    throw new NotFoundError(TEMPORAL_ERROR_MESSAGES.notFound);
  }
  if (error instanceof WorkflowUpdateFailedError) {
    const cause = (error.cause as Error | undefined)?.message;
    throw new InputError(cause ? `${error.message}: ${cause}` : error.message);
  }
  if (error instanceof WorkflowUpdateRPCTimeoutOrCancelledError) {
    throw new ServiceUnavailableError(TEMPORAL_ERROR_MESSAGES.updateTimeout);
  }
  if (grpcErrorOf(error).code !== undefined) return mapCommandError(error);
  throw error;
}
