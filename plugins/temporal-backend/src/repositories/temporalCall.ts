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

import type { LoggerService } from '@backstage/backend-plugin-api';
import type { Connection } from '@temporalio/client';
import type { TemporalService } from '@kwkevinchan/backstage-plugin-temporal-node';
import { TemporalMetrics } from '../lib/metrics';
import {
  describeTemporalFailure,
  grpcErrorOf,
  mapConnectionError,
} from './errors';

/** The category of a query of the user, whose missed deadline is not Temporal's. */
export const QUERY_CALL = 'queryWorkflow';

/** What {@link callTemporal} needs to know about one call. */
export interface TemporalCallOptions {
  /** Deadline of the call, in milliseconds. */
  timeoutMs: number;
  /** Rethrows the errors of the call. */
  mapError: (error: unknown) => never;
  /**
   * The category of the call, a fixed string such as `describeWorkflowExecution`
   * or `schedule.list`, logged as `temporalCall`.
   */
  temporalCall: string;
  namespace?: string;
  logger: LoggerService;
  /** Custom call metrics; failures here are ignored. */
  metrics?: TemporalMetrics;
}

/**
 * Calls Temporal: gets the connection, runs `call` under a deadline of
 * `timeoutMs` (every gRPC request made inside it, by the workflow service
 * or by a schedule client of the connection), and rethrows its errors with
 * `mapError`. A connection that cannot be opened is logged at `warn` and
 * rethrown as a 503. That log has the category, the namespace and the name
 * of the error only: the message and the connection settings stay out,
 * because a custom `getConnection` (for example mTLS) can fail with a path
 * or key material in the message.
 *
 * Every call is logged: a `debug` with the category, namespace and duration;
 * a failure with the gRPC status as well, read before the error is mapped
 * (the mapped error does not keep it), at `warn` when the server or the
 * backend's credentials are at fault and at `debug` when the request is.
 * Only IDs, names, statuses, durations and the message of the error are
 * logged, never what a call sends or receives.
 */
/** Low-cardinality `error.type`: a gRPC status name, or the error name. */
function callErrorType(
  error: unknown,
  options: { query?: boolean } = {},
): string {
  const failure = describeTemporalFailure(error, options);
  return failure.grpcStatus ?? failure.errorName;
}

export async function callTemporal<T>(
  temporal: Pick<TemporalService, 'getConnection'>,
  options: TemporalCallOptions,
  call: (connection: Connection) => Promise<T>,
): Promise<T> {
  const { timeoutMs, mapError, temporalCall, namespace, metrics } = options;
  const startedAt = Date.now();
  const record = (errorType?: string, durationMs?: number) => {
    metrics?.recordCall({
      operation: temporalCall,
      namespace,
      durationSeconds: (durationMs ?? Date.now() - startedAt) / 1000,
      errorType,
    });
  };
  const connection = await temporal
    .getConnection({ namespace })
    .catch(error => {
      // The name only. The message of a custom `getConnection` can name a
      // key file or other connection settings, and the mapped 503 does not
      // keep the original error either.
      const errorName = error instanceof Error ? error.name : 'Error';
      options.logger
        .child({
          temporalCall,
          ...(namespace !== undefined ? { namespace } : {}),
          errorName,
        })
        .warn('Could not open the connection to Temporal');
      record(callErrorType(error));
      return mapConnectionError(error);
    });
  const started = Date.now();
  const fields = () => ({
    temporalCall,
    ...(namespace !== undefined ? { namespace } : {}),
    durationMs: Date.now() - started,
  });
  try {
    const result = await connection.withDeadline(started + timeoutMs, () =>
      call(connection),
    );
    const durationMs = Date.now() - started;
    options.logger.child(fields()).debug('Called Temporal');
    record('none', durationMs);
    return result;
  } catch (error) {
    const durationMs = Date.now() - started;
    const { level, ...failure } = describeTemporalFailure(error, {
      query: temporalCall === QUERY_CALL,
    });
    options.logger
      .child({
        ...fields(),
        timeoutMs,
        ...failure,
        // What Temporal said stays in the log; the error that `mapError`
        // throws has fixed text.
        errorMessage: grpcErrorOf(error).message,
      })
      [level]('Call to Temporal failed');
    record(
      callErrorType(error, { query: temporalCall === QUERY_CALL }),
      durationMs,
    );
    return mapError(error);
  }
}
